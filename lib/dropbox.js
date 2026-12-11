import {tryToCatch} from 'try-to-catch';
import {Dropbox as _Dropbox} from 'dropbox';
import _dropboxStreamPkg from 'dropbox-stream';

const _dropboxStream = _dropboxStreamPkg;
import {dropboxify as _dropboxify} from 'dropboxify';

const isError = (a) => a instanceof Error;
const {defineProperty} = Object;
const isString = (a) => typeof a === 'string';

const _fetch = fetch;

const getDropbox = (accessToken, overrides = {}) => {
    const {
        Dropbox = _Dropbox,
        fetch: customFetch,
    } = overrides;
    
    return new Dropbox({
        accessToken,
        fetch: customFetch,
    });
};

const customFetch = (fetch) => async (url, options) => {
    const response = await fetch(url, options);
    
    return defineProperty(response, 'buffer', {
        value: response.arrayBuffer,
    });
};

export const readFile = async (token, path, overrides = {}) => {
    checkToken(token);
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
    
    const dbx = getDropbox(token, {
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
    checkToken(token);
    checkPath(path);
    
    const [error, result] = await tryToCatch(_writeFile, token, path, contents, overrides);
    
    if (error)
        return getError(error);
    
    return result;
};

function _writeFile(token, path, contents, overrides) {
    const {
        Dropbox = _Dropbox,
    } = overrides;
    
    const dbx = getDropbox(token, {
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

export const createWriteStream = (token, path, overrides = {}) => {
    const {
        dropboxStream = _dropboxStream,
    } = overrides;
    
    checkToken(token);
    checkPath(path);
    
    return dropboxStream.createDropboxUploadStream({
        token,
        path,
        autorename: false,
        mode: 'overwrite',
        chunkSize: 1000 * 1024,
    });
};

export const createReadStream = (token, path, overrides = {}) => {
    const {
        dropboxStream = _dropboxStream,
    } = overrides;
    
    checkToken(token);
    checkPath(path);
    
    return dropboxStream.createDropboxDownloadStream({
        token,
        path,
    });
};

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
    checkToken(token);
    checkPath(path);
    
    const [error, result] = await tryToCatch(_mkdir, token, path, overrides);
    
    if (error)
        return getError(error);
    
    return result;
};

function _mkdir(token, path, overrides) {
    const {
        Dropbox = _Dropbox,
    } = overrides;
    
    const dbx = getDropbox(token, {
        Dropbox,
    });
    
    return dbx.filesCreateFolderV2({
        path,
    });
}

export const copy = async (token, from, to, overrides = {}) => {
    checkToken(token);
    checkFrom(from);
    checkTo(to);
    
    const [error, result] = await tryToCatch(_relocate, 'filesCopyV2', token, from, to, overrides);
    
    if (error)
        return getError(error);
    
    return result;
};

export const move = async (token, from, to, overrides = {}) => {
    checkToken(token);
    checkFrom(from);
    checkTo(to);
    
    const [error, result] = await tryToCatch(_relocate, 'filesMoveV2', token, from, to, overrides);
    
    if (error)
        return getError(error);
    
    return result;
};

function _relocate(method, token, from, to, overrides) {
    const {
        Dropbox = _Dropbox,
    } = overrides;
    
    const dbx = getDropbox(token, {
        Dropbox,
    });
    
    const filesRelocation = {
        from_path: from,
        to_path: to,
    };
    
    return dbx[method](filesRelocation);
}

export const remove = async (token, path, overrides = {}) => {
    checkToken(token);
    checkPath(path);
    
    const [error, result] = await tryToCatch(_remove, token, path, overrides);
    
    if (error)
        return getError(error);
    
    return result;
};

function _remove(token, path, overrides) {
    const {
        Dropbox = _Dropbox,
    } = overrides;
    
    const dbx = getDropbox(token, {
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
