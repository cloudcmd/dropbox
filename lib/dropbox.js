import {Writable, PassThrough} from 'node:stream';
import {request as _request} from 'node:https';
import {Buffer} from 'node:buffer';
import {tryToCatch} from 'try-to-catch';
import {tryCatch} from 'try-catch';
import {
    Dropbox as _Dropbox,
    DropboxAuth as _DropboxAuth,
} from 'dropbox';
import {dropboxify as _dropboxify} from 'dropboxify';

const noop = () => {};
const isUndefined = (a) => typeof a === 'undefined';
const isError = (a) => a instanceof Error;
const {defineProperty} = Object;
const isString = (a) => typeof a === 'string';
const isFilled = (a) => isString(a) && a.length > 0;
const isCredentials = (a) => a && isFilled(a.clientId) && isFilled(a.refreshToken);

const _fetch = fetch;
const contentApiHost = 'content.dropboxapi.com';

export const resolveAccessToken = async (token, overrides = {}) => {
    if (isString(token))
        return token;
    
    const {
        DropboxAuth = _DropboxAuth,
    } = overrides;
    
    const auth = new DropboxAuth({
        clientId: token.clientId,
        refreshToken: token.refreshToken,
    });
    
    await auth.checkAndRefreshAccessToken();
    
    return auth.getAccessToken();
};

const getDropbox = async (token, overrides = {}) => {
    const {
        Dropbox = _Dropbox,
        fetch: customFetchFn,
    } = overrides;
    
    const accessToken = await resolveAccessToken(token, overrides);
    
    return new Dropbox({
        accessToken,
        fetch: customFetchFn,
    });
};

const customFetch = (fetch) => async (url, options) => {
    const response = await fetch(url, options);
    
    return defineProperty(response, 'buffer', {
        value: response.arrayBuffer,
    });
};

export const readFile = async (token, path, overrides = {}) => {
    checkTokenOrCredentials(token);
    checkPath(path);
    
    const [error, result] = await tryToCatch(_readFile, token, path, overrides);
    
    if (error)
        return getError(error);
    
    return result;
};

async function _readFile(token, path, overrides) {
    const {
        fetch = _fetch,
        Dropbox = _Dropbox,
    } = overrides;
    
    const dbx = await getDropbox(token, {
        ...overrides,
        Dropbox,
        fetch: customFetch(fetch),
    });
    
    const {link} = await dbx.filesGetTemporaryLink({
        path,
    });
    
    const {body} = await fetch(link);
    
    return body;
}

export const writeFile = async (token, path, contents = '', overrides = {}) => {
    checkTokenOrCredentials(token);
    checkPath(path);
    
    const [error, result] = await tryToCatch(_writeFile, token, path, contents, overrides);
    
    if (error)
        return getError(error);
    
    return result;
};

async function _writeFile(token, path, contents, overrides) {
    const {
        Dropbox = _Dropbox,
    } = overrides;
    
    const dbx = await getDropbox(token, {
        ...overrides,
        Dropbox,
    });
    
    const file = {
        path,
        contents,
        mode: {
            '.tag': 'overwrite',
        },
    };
    
    return dbx.filesUpload(file);
}

function sendContentApiRequest(overrides, apiPath, headers, data) {
    const {
        request = _request,
    } = overrides;
    
    return new Promise((resolve, reject) => {
        const req = request({
            host: contentApiHost,
            path: apiPath,
            method: 'POST',
            headers,
        }, resolve);
        
        req.on('error', reject);
        req.end(data);
    });
}

function readRawBody(response) {
    return new Promise((resolve, reject) => {
        let body = '';
        
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
            body += chunk;
        });
        response.on('end', () => resolve(body));
        response.on('error', reject);
    });
}

async function createContentApiError(response) {
    const body = await readRawBody(response);
    const [parseError, json] = tryCatch(JSON.parse, body);
    
    if (!parseError && json && isString(json.error_summary))
        return Error(json.error_summary);
    
    return Error(body || `Dropbox API responded with status ${response.statusCode}`);
}

async function callContentApi(overrides, apiPath, args, data) {
    const headers = {
        Authorization: `Bearer ${overrides.accessToken}`,
    };
    
    if (args)
        headers['Dropbox-API-Arg'] = JSON.stringify(args);
    
    if (!isUndefined(data))
        headers['Content-Type'] = 'application/octet-stream';
    
    const response = await sendContentApiRequest(overrides, apiPath, headers, data);
    
    if (response.statusCode !== 200)
        throw await createContentApiError(response);
    
    return response;
}

async function callContentApiJson(overrides, apiPath, args, data) {
    const response = await callContentApi(overrides, apiPath, args, data);
    const body = await readRawBody(response);
    
    return JSON.parse(body);
}

export const createReadStream = (token, path, overrides = {}) => {
    checkTokenOrCredentials(token);
    checkPath(path);
    
    const stream = new PassThrough();
    
    downloadInto(stream, token, path, overrides).catch(noop);
    
    return stream;
};

async function downloadInto(stream, token, path, overrides) {
    const [error, response] = await tryToCatch(fetchDownloadResponse, token, path, overrides);
    
    if (error)
        return stream.emit('error', error);
    
    response.on('error', (e) => stream.emit('error', e));
    response.pipe(stream);
}

async function fetchDownloadResponse(token, path, overrides) {
    const accessToken = await resolveAccessToken(token, overrides);
    
    return await callContentApi({
        ...overrides,
        accessToken,
    }, '/2/files/download', {
        path,
    });
}

export const createWriteStream = (token, path, overrides = {}) => {
    checkTokenOrCredentials(token);
    checkPath(path);
    
    return new DropboxUploadStream(token, path, overrides);
};

class DropboxUploadStream extends Writable {
    constructor(token, path, overrides) {
        super();
        
        const {
            chunkSize = 1000 * 1024,
            mode = 'add',
            autorename = true,
        } = overrides;
        
        this.accessTokenPromise = resolveAccessToken(token, overrides);
        this.accessTokenPromise.catch(noop);
        this.path = path;
        this.overrides = overrides;
        this.chunkSize = chunkSize;
        this.mode = mode;
        this.autorename = autorename;
        this.buffer = Buffer.alloc(0);
        this.sessionId = null;
        this.offset = 0;
    }
    
    _write(chunk, encoding, callback) {
        this.buffer = Buffer.concat([this.buffer, chunk]);
        
        if (this.buffer.length < this.chunkSize)
            return callback();
        
        this.flush(false, callback);
    }
    
    _final(callback) {
        this.flush(true, callback);
    }
    
    flush(isLast, callback) {
        tryToCatch(this.appendOrFinish.bind(this), isLast).then(([error]) => {
            callback(error);
        });
    }
    
    async appendOrFinish(isLast) {
        if (!this.sessionId && isLast)
            return await this.upload();
        
        if (!this.sessionId)
            return await this.uploadStart();
        
        if (isLast)
            return await this.uploadFinish();
        
        return await this.uploadAppend();
    }
    
    async upload() {
        const data = this.consumeBuffer();
        const args = {
            path: this.path,
            mode: this.mode,
            autorename: this.autorename,
        };
        
        const result = await this.callApiJson('/2/files/upload', args, data);
        
        this.emit('metadata', result);
    }
    
    async uploadStart() {
        const data = this.consumeBuffer();
        const result = await this.callApiJson('/2/files/upload_session/start', {close: false}, data);
        
        this.sessionId = result.session_id;
        this.offset += data.length;
    }
    
    async uploadAppend() {
        const data = this.consumeBuffer();
        const args = {
            cursor: {
                session_id: this.sessionId,
                offset: this.offset,
            },
            close: false,
        };
        
        await this.callApi('/2/files/upload_session/append_v2', args, data);
        
        this.offset += data.length;
    }
    
    async uploadFinish() {
        const data = this.consumeBuffer();
        const args = {
            cursor: {
                session_id: this.sessionId,
                offset: this.offset,
            },
            commit: {
                path: this.path,
                mode: this.mode,
                autorename: this.autorename,
            },
        };
        
        const result = await this.callApiJson('/2/files/upload_session/finish', args, data);
        
        this.offset += data.length;
        this.emit('metadata', result);
    }
    
    async callApi(apiPath, args, data) {
        const accessToken = await this.accessTokenPromise;
        
        return await callContentApi({
            ...this.overrides,
            accessToken,
        }, apiPath, args, data);
    }
    
    async callApiJson(apiPath, args, data) {
        const accessToken = await this.accessTokenPromise;
        
        return await callContentApiJson({
            ...this.overrides,
            accessToken,
        }, apiPath, args, data);
    }
    
    consumeBuffer() {
        const data = this.buffer;
        
        this.buffer = Buffer.alloc(0);
        
        return data;
    }
}

export const readDir = async (token, path, options = {}, overrides = {}) => {
    const {
        dropboxify = _dropboxify,
    } = overrides;
    
    checkToken(token);
    checkPath(path);
    
    const [error, result] = await tryToCatch(dropboxify, token, path, options);
    
    if (error)
        return getError(error);
    
    return result;
};

export const mkdir = async (token, path, overrides = {}) => {
    checkTokenOrCredentials(token);
    checkPath(path);
    
    const [error, result] = await tryToCatch(_mkdir, token, path, overrides);
    
    if (error)
        return getError(error);
    
    return result;
};

async function _mkdir(token, path, overrides) {
    const {
        Dropbox = _Dropbox,
    } = overrides;
    
    const dbx = await getDropbox(token, {
        ...overrides,
        Dropbox,
    });
    
    return dbx.filesCreateFolderV2({
        path,
    });
}

export const copy = async (token, from, to, overrides = {}) => {
    checkTokenOrCredentials(token);
    checkFrom(from);
    checkTo(to);
    
    const [error, result] = await tryToCatch(_relocate, 'filesCopyV2', token, from, to, overrides);
    
    if (error)
        return getError(error);
    
    return result;
};

export const move = async (token, from, to, overrides = {}) => {
    checkTokenOrCredentials(token);
    checkFrom(from);
    checkTo(to);
    
    const [error, result] = await tryToCatch(_relocate, 'filesMoveV2', token, from, to, overrides);
    
    if (error)
        return getError(error);
    
    return result;
};

async function _relocate(method, token, from, to, overrides) {
    const {
        Dropbox = _Dropbox,
    } = overrides;
    
    const dbx = await getDropbox(token, {
        ...overrides,
        Dropbox,
    });
    
    const filesRelocation = {
        from_path: from,
        to_path: to,
    };
    
    return dbx[method](filesRelocation);
}

export const remove = async (token, path, overrides = {}) => {
    checkTokenOrCredentials(token);
    checkPath(path);
    
    const [error, result] = await tryToCatch(_remove, token, path, overrides);
    
    if (error)
        return getError(error);
    
    return result;
};

async function _remove(token, path, overrides) {
    const {
        Dropbox = _Dropbox,
    } = overrides;
    
    const dbx = await getDropbox(token, {
        ...overrides,
        Dropbox,
    });
    
    return dbx.filesDeleteV2({
        path,
    });
}

function getError(e) {
    if (isError(e))
        throw e;
    
    if (isString(e.error))
        throw Error(e.error);
    
    const errorSummary = e.error?.error_summary;
    
    if (!isString(errorSummary))
        throw Error(e.error_summary || e.message || 'Unknown Dropbox error');
    
    if (errorSummary.includes('path/conflict/folder/'))
        return;
    
    throw Error(errorSummary);
}

function checkToken(token) {
    if (!isString(token))
        throw Error('token should be a string!');
}

function checkTokenOrCredentials(token) {
    if (isString(token) || isCredentials(token))
        return;
    
    throw Error('token should be a string, or a {clientId, refreshToken} object!');
}

function checkFrom(from) {
    if (!isString(from))
        throw Error('from should be a string!');
}

function checkTo(to) {
    if (!isString(to))
        throw Error('to should be a string!');
}

function checkPath(path) {
    if (!isString(path))
        throw Error('path should be a string!');
}
