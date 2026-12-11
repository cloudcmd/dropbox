'use strict';

const {tryToCatch} = require('try-to-catch');
const isError = (a) => a instanceof Error;
const {Dropbox: _Dropbox} = require('dropbox');
const dropboxStream = require('dropbox-stream');
const dropboxify = require('dropboxify');
const {defineProperty} = Object;
const isString = (a) => typeof a === 'string';

const _fetch = fetch;

const getDropbox = (accessToken, {Dropbox = _Dropbox} = {}) => {
    return new Dropbox({
        accessToken,
        fetch: customFetch,
    });
};

const ewrap = (promise) => async (...args) => {
    const [error, result] = await tryToCatch(promise, ...args);
    
    if (error)
        return getError(error);
    
    return result;
};

const customFetch = async (url, options) => {
    const response = await fetch(url, options);
    
    return defineProperty(response, 'buffer', {
        value: response.arrayBuffer,
    });
};

module.exports.readFile = ewrap(async (token, path, overrides = {}) => {
    const {
        fetch = _fetch,
        Dropbox = _Dropbox,
    } = overrides;
    checkToken(token);
    checkPath(path);
    
    const dbx = getDropbox(token, {
        Dropbox,
    });
    
    const {link} = await dbx.filesGetTemporaryLink({
        path,
    });
    
    const {body} = await fetch(link);
    
    return body;
});

module.exports.writeFile = ewrap((token, path, contents = '') => {
    checkToken(token);
    checkPath(path);
    
    const dbx = getDropbox(token);
    const file = {
        path,
        contents,
        mode: {
            '.tag': 'overwrite',
        },
    };
    
    return dbx.filesUpload(file);
});

module.exports.createWriteStream = (token, path) => {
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

module.exports.createReadStream = (token, path) => {
    checkToken(token);
    checkPath(path);
    
    return dropboxStream.createDropboxDownloadStream({
        token,
        path,
    });
};

module.exports.readDir = ewrap((token, path, options = {}) => {
    checkToken(token);
    checkPath(path);
    
    return dropboxify(token, path, options);
});

module.exports.mkdir = ewrap((token, path) => {
    checkToken(token);
    checkPath(path);
    
    const dbx = getDropbox(token);
    
    return dbx.filesCreateFolderV2({
        path,
    });
});

module.exports.copy = ewrap((token, from, to) => {
    checkToken(token);
    checkFrom(from);
    checkTo(to);
    
    const dbx = getDropbox(token);
    
    const filesRelocation = {
        from_path: from,
        to_path: to,
    };
    
    return dbx.filesCopyV2(filesRelocation);
});

module.exports.move = ewrap((token, from, to) => {
    checkToken(token);
    checkFrom(from);
    checkTo(to);
    
    const dbx = getDropbox(token);
    
    const filesRelocation = {
        from_path: from,
        to_path: to,
    };
    
    return dbx.filesMoveV2(filesRelocation);
});

module.exports.remove = ewrap((token, path) => {
    checkToken(token);
    checkPath(path);
    
    const dbx = getDropbox(token);
    
    return dbx.filesDeleteV2({
        path,
    });
});

function getError(e) {
    if (isError(e))
        throw e;
    
    if (isString(e.error))
        throw Error(e.error);
    
    if (e.error.error_summary.includes('path/conflict/folder/'))
        return;
    
    throw Error(e.error.error_summary);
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
