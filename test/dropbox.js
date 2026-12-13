import {tryCatch} from 'try-catch';
import {test, stub} from 'supertape';
import stringToStream from 'string-to-stream';
import {pullout} from 'pullout';
import {tryToCatch} from 'try-to-catch';
import {dropboxify} from 'dropboxify';
import * as dropbox from '../lib/dropbox.js';

const noop = () => {};

const {
    writeFile,
    readDir,
    copy,
} = dropbox;

const resolve = stub().resolves();

test('dropbox: readDir: no token', async (t) => {
    const [e] = await tryToCatch(readDir);
    
    t.equal(e.message, 'token should be a string!', 'should throw when no token');
    t.end();
});

test('dropbox: readDir: no path', async (t) => {
    const [e] = await tryToCatch(readDir, '');
    
    t.equal(e.message, 'path should be a string!', 'should throw when no dir');
    t.end();
});

test('dropbox: readDir: dropboxify: call', async (t) => {
    const path = '/';
    const dropboxify = stub(resolve);
    
    await readDir('token', path, {}, {
        dropboxify,
    });
    
    const args = ['token', '/', {}];
    
    t.calledWith(dropboxify, args, 'should call dropboxify');
    t.end();
});

test('dropbox: read: dropboxify: call: options', async (t) => {
    const path = '/';
    const dropboxify = stub(resolve);
    
    await readDir('token', path, {raw: true}, {
        dropboxify,
    });
    
    const args = ['token', '/', {
        raw: true,
    }];
    
    t.calledWith(dropboxify, args, 'should call dropboxify');
    t.end();
});

test('dropbox: readDir: dropboxify: error', async (t) => {
    const path = '/';
    const error = Error('boom');
    const dropboxify = stub().rejects(error);
    
    const [e] = await tryToCatch(readDir, 'token', path, {}, {
        dropboxify,
    });
    
    t.equal(e, error, 'should return error');
    t.end();
});

test('dropbox: createWriteStream: no token', (t) => {
    const [error] = tryCatch(dropbox.createWriteStream);
    
    t.equal(error.message, 'token should be a string!', 'should throw when no token');
    t.end();
});

test('dropbox: createWriteStream: no path', (t) => {
    const [error] = tryCatch(dropbox.createWriteStream, 'token');
    
    t.equal(error.message, 'path should be a string!', 'should throw when no path');
    t.end();
});

test('dropbox: createWriteStream: createDropboxUploadStream', (t) => {
    const createDropboxUploadStream = stub();
    
    const token = 'token';
    const path = '/hello';
    const chunkSize = 1_024_000;
    const autorename = false;
    const mode = 'overwrite';
    
    dropbox.createWriteStream(token, path, {
        dropboxStream: {
            createDropboxUploadStream,
        },
    });
    
    const expected = {
        token,
        path,
        chunkSize,
        mode,
        autorename,
    };
    
    t.calledWith(createDropboxUploadStream, [expected], 'should call createDropboxUploadStream');
    t.end();
});

test('dropbox: createWriteStream: result', async (t) => {
    const str = 'hello';
    const createDropboxUploadStream = stub().returns(stringToStream(str));
    
    const token = 'token';
    const filepath = '/hello';
    
    const stream = dropbox.createWriteStream(token, filepath, {
        dropboxStream: {
            createDropboxUploadStream,
        },
    });
    
    const data = await pullout(stream);
    
    t.equal(data, str);
    t.end();
});

test('dropbox: createReadStream: no token', (t) => {
    const [error] = tryCatch(dropbox.createReadStream);
    
    t.equal(error.message, 'token should be a string!', 'should throw when no token');
    t.end();
});

test('dropbox: createReadStream: no path', (t) => {
    const [error] = tryCatch(dropbox.createReadStream, 'token');
    
    t.equal(error.message, 'path should be a string!', 'should throw when no path');
    t.end();
});

test('dropbox: createReadStream: createDropboxDownloadStream', (t) => {
    const createDropboxDownloadStream = stub();
    
    const token = 'token';
    const path = '/hello';
    
    dropbox.createReadStream(token, path, {
        dropboxStream: {
            createDropboxDownloadStream,
        },
    });
    
    const expected = {
        token,
        path,
    };
    
    t.calledWith(createDropboxDownloadStream, [expected], 'should call createDropboxUploadStream');
    t.end();
});

test('dropbox: createReadStream: result', async (t) => {
    const str = 'hello';
    const createDropboxDownloadStream = stub().returns(stringToStream(str));
    
    const token = 'token';
    const path = '/hello';
    
    const stream = dropbox.createReadStream(token, path, {
        dropboxStream: {
            createDropboxDownloadStream,
        },
    });
    
    const data = await pullout(stream, 'string');
    
    t.equal(data, str);
    t.end();
});

test('dropbox: createReadStream: real dropbox-stream import exposes createDropboxDownloadStream', (t) => {
    const token = 'token';
    const path = '/hello';
    
    // no `overrides.dropboxStream` here: exercises the real import of
    // 'dropbox-stream', catching CJS/ESM interop issues that a full mock hides.
    const [error, stream] = tryCatch(dropbox.createReadStream, token, path);
    
    if (stream)
        stream.on('error', noop);
    
    t.notOk(error, 'should not throw when calling the real dropbox-stream import');
    t.end();
});

test('dropbox: createWriteStream: real dropbox-stream import exposes createDropboxUploadStream', (t) => {
    const token = 'token';
    const path = '/hello';
    
    const [error, stream] = tryCatch(dropbox.createWriteStream, token, path);
    
    if (stream)
        stream.on('error', noop);
    
    t.notOk(error, 'should not throw when calling the real dropbox-stream import');
    t.end();
});

test('dropbox: writeFile: no args', async (t) => {
    const [e] = await tryToCatch(writeFile);
    
    t.equal(e.message, 'token should be a string, or a {clientId, refreshToken} object!', 'should throw');
    t.end();
});

test('dropbox: writeFile: no path', async (t) => {
    const [e] = await tryToCatch(writeFile, 'token', null, null);
    
    t.equal(e.message, 'path should be a string!', 'should throw');
    t.end();
});

test('dropbox: writeFile: wrong path', async (t) => {
    const error = 'Error in call to API function "files/upload"';
    
    const filesUpload = stub().returns(Promise.reject({
        error,
    }));
    
    const Dropbox = function() {
        this.filesUpload = filesUpload;
    };
    
    const path = 'abc';
    const contents = null;
    
    const [e] = await tryToCatch(writeFile, 'token', path, contents, {
        Dropbox,
    });
    
    t.equal(e.message, error, 'should return error');
    t.end();
});

test('dropbox: writeFile: no contents', async (t) => {
    const promise = new Promise((resolve) => resolve('hello'));
    
    const filesUpload = stub().returns(promise);
    
    const Dropbox = function() {
        this.filesUpload = filesUpload;
    };
    
    const path = '/abc';
    
    const file = {
        path,
        contents: '',
        mode: {
            '.tag': 'overwrite',
        },
    };
    
    await writeFile('token', path, undefined, {
        Dropbox,
    });
    
    t.calledWith(filesUpload, [file], 'should call filesGetTemporaryLink');
    t.end();
});

test('dropbox: writeFile', async (t) => {
    const promise = new Promise((resolve) => resolve('hello'));
    
    const filesUpload = stub().returns(promise);
    
    const Dropbox = function() {
        this.filesUpload = filesUpload;
    };
    
    const path = '/abc';
    const contents = 'hello world';
    
    const file = {
        path,
        contents,
        mode: {
            '.tag': 'overwrite',
        },
    };
    
    await writeFile('token', path, contents, {
        Dropbox,
    });
    
    t.calledWith(filesUpload, [file], 'should call filesGetTemporaryLink');
    t.end();
});

test('dropbox: readFile', async (t) => {
    const promise = stub().resolves('hello');
    const filesGetTemporaryLink = stub().returns(promise);
    
    const Dropbox = function() {
        this.filesGetTemporaryLink = filesGetTemporaryLink;
    };
    
    const path = '/abc';
    
    await dropbox.readFile('token', path, {
        fetch: getFetch(),
        Dropbox,
    });
    
    const args = [{
        path,
    }];
    
    t.calledWith(filesGetTemporaryLink, args, 'should call filesGetTemporaryLink');
    t.end();
});

test('dropbox: readFile: customFetch: buffer', async (t) => {
    const link = 'https://example.com/file';
    const promise = stub().resolves(link);
    const filesGetTemporaryLink = stub().returns(promise);
    
    let capturedFetch;
    
    const Dropbox = function({fetch}) {
        capturedFetch = fetch;
        this.filesGetTemporaryLink = filesGetTemporaryLink;
    };
    
    const response = {
        arrayBuffer: stub().resolves('buf'),
    };
    
    const fetch = stub().resolves(response);
    
    const path = '/abc';
    
    await dropbox.readFile('token', path, {
        fetch,
        Dropbox,
    });
    
    const wrapped = await capturedFetch('https://example.com', {});
    
    t.equal(wrapped.buffer, response.arrayBuffer, 'should add buffer property');
    t.end();
});

test('dropbox: readFile: error', async (t) => {
    const error = Error('Error in call to API function "files/get_temporary_link": request body: path: The root');
    const filesGetTemporaryLink = stub().rejects(error);
    
    const Dropbox = function() {
        this.filesGetTemporaryLink = filesGetTemporaryLink;
    };
    
    const path = '/abc';
    
    const [e] = await tryToCatch(dropbox.readFile, 'token', path, {
        fetch: getFetch(),
        Dropbox,
    });
    
    t.equal(e, error);
    t.end();
});

test('dropbox: readFile: error: no error property', async (t) => {
    const filesGetTemporaryLink = stub().rejects({
        status: 409,
    });
    
    const Dropbox = function() {
        this.filesGetTemporaryLink = filesGetTemporaryLink;
    };
    
    const path = '/abc';
    
    const [e] = await tryToCatch(dropbox.readFile, 'token', path, {
        fetch: getFetch(),
        Dropbox,
    });
    
    t.notOk(e instanceof TypeError, 'should not throw a TypeError from getError internals');
    t.end();
});

test('dropbox: copy', async (t) => {
    const from = 'a';
    const to = 'b';
    const promise = stub().resolves('hello');
    
    const filesCopyV2 = stub().returns(promise);
    
    const Dropbox = function() {
        this.filesCopyV2 = filesCopyV2;
    };
    
    const args = {
        from_path: from,
        to_path: to,
    };
    
    await copy('token', from, to, {
        Dropbox,
    });
    
    t.calledWith(filesCopyV2, [args], 'should call filesCopyV2');
    t.end();
});

test('dropbox: mkdir', async (t) => {
    const promise = stub().resolves('hello');
    const filesCreateFolderV2 = stub().returns(promise);
    
    const Dropbox = function() {
        this.filesCreateFolderV2 = filesCreateFolderV2;
    };
    
    const path = '/hello';
    
    const args = {
        path,
    };
    
    await dropbox.mkdir('token', path, {
        Dropbox,
    });
    
    t.calledWith(filesCreateFolderV2, [args], 'should call filesCreateFolderV2');
    t.end();
});

test('dropbox: mkdir: error: conflict folder', async (t) => {
    const filesCreateFolderV2 = stub(() => {
        throw {
            error: {
                error_summary: 'path/conflict/folder/...',
            },
        };
    });
    
    const Dropbox = function() {
        this.filesCreateFolderV2 = filesCreateFolderV2;
    };
    
    const path = '/hello';
    
    const args = {
        path,
    };
    
    await dropbox.mkdir('token', path, {
        Dropbox,
    });
    
    t.calledWith(filesCreateFolderV2, [args], 'should call filesCreateFolderV2');
    t.end();
});

test('dropbox: copy: error', async (t) => {
    const from = 'a';
    const to = 'b';
    const error = Error('path_lookup/not_found/..');
    
    const filesCopyV2 = () => {
        throw error;
    };
    
    const Dropbox = function() {
        this.filesCopyV2 = filesCopyV2;
    };
    
    const [e] = await tryToCatch(copy, 'token', from, to, {
        Dropbox,
    });
    
    t.equal(e, error);
    t.end();
});

test('dropbox: copy: no from: error', async (t) => {
    const [e] = await tryToCatch(copy, 'token', null, null);
    
    t.equal(e.message, 'from should be a string!', 'should throw');
    t.end();
});

test('dropbox: copy: no to: error', async (t) => {
    const [e] = await tryToCatch(copy, 'token', 'hello', null);
    
    t.equal(e.message, 'to should be a string!', 'should throw');
    t.end();
});

test('dropbox: move', async (t) => {
    const from = 'a';
    const to = 'b';
    const promise = stub().resolves('hello');
    const filesMoveV2 = stub().returns(promise);
    
    const Dropbox = function() {
        this.filesMoveV2 = filesMoveV2;
    };
    
    const args = {
        from_path: from,
        to_path: to,
    };
    
    await dropbox.move('token', from, to, {
        Dropbox,
    });
    
    t.calledWith(filesMoveV2, [args], 'should call filesMoveV2');
    t.end();
});

test('dropbox: move: no token', async (t) => {
    const [e] = await tryToCatch(dropbox.move);
    
    t.equal(e.message, 'token should be a string, or a {clientId, refreshToken} object!', 'should throw');
    t.end();
});

test('dropbox: move: error', async (t) => {
    const from = 'a';
    const to = 'b';
    const error = Error('path_loockup/not_found/..');
    
    const filesMoveV2 = () => {
        throw error;
    };
    
    const Dropbox = function() {
        this.filesMoveV2 = filesMoveV2;
    };
    
    const [e] = await tryToCatch(dropbox.move, 'token', from, to, {
        Dropbox,
    });
    
    t.equal(e, error);
    t.end();
});

test('dropbox: remove: no token', async (t) => {
    const [e] = await tryToCatch(dropbox.remove);
    
    t.equal(e.message, 'token should be a string, or a {clientId, refreshToken} object!', 'should throw');
    t.end();
});

test('dropbox: remove: no path', async (t) => {
    const [e] = await tryToCatch(dropbox.remove, 'token');
    
    t.equal(e.message, 'path should be a string!', 'should throw');
    t.end();
});

test('dropbox: remove', async (t) => {
    const promise = stub().resolves('hello');
    const filesDeleteV2 = stub().returns(promise);
    
    const Dropbox = function() {
        this.filesDeleteV2 = filesDeleteV2;
    };
    
    const path = 'hello';
    
    const result = await dropbox.remove('token', path, {
        Dropbox,
    });
    
    t.equal(result, promise, 'should return result');
    t.end();
});

test('dropbox: remove: error', async (t) => {
    const error_summary = 'path_loockup/not_found/..';
    const error = Error(error_summary);
    
    const promise = new Promise((resolve, reject) => {
        return reject({
            error: {
                error_summary,
            },
        });
    });
    
    const filesDeleteV2 = stub().returns(promise);
    
    const Dropbox = function() {
        this.filesDeleteV2 = filesDeleteV2;
    };
    
    const path = 'hello';
    
    const [e] = await tryToCatch(dropbox.remove, 'token', path, {
        Dropbox,
    });
    
    t.deepEqual(e, error);
    t.end();
});

function getFetch() {
    const body = {};
    const fetch = stub().resolves({
        body,
    });
    
    return fetch;
}

test('dropbox: readDir: dropboxify: no override: real export shape', (t) => {
    t.equal(typeof dropboxify, 'function', 'dropboxify should export a callable function');
    t.end();
});

test('dropbox: readDir: dropboxify: no override: wired correctly', async (t) => {
    const {readDir} = dropbox;
    const [e] = await tryToCatch(readDir, 'bad-token', '/');
    
    t.notEqual(e.message, 'fn should be a function!', 'should not fail on the default wiring');
    t.end();
});

test('dropbox: resolveAccessToken: string token', async (t) => {
    const token = await dropbox.resolveAccessToken('plain-token');
    
    t.equal(token, 'plain-token', 'should return the string token unchanged');
    t.end();
});

test('dropbox: resolveAccessToken: credentials object: returns the refreshed access token', async (t) => {
    const DropboxAuth = function() {
        this.checkAndRefreshAccessToken = stub().resolves();
        this.getAccessToken = stub().returns('fresh-access-token');
    };
    
    const token = await dropbox.resolveAccessToken({
        clientId: 'client-id',
        refreshToken: 'refresh-token',
    }, {
        DropboxAuth,
    });
    
    t.equal(token, 'fresh-access-token', 'should return the refreshed access token');
    t.end();
});

test('dropbox: resolveAccessToken: credentials object: checks and refreshes the access token', async (t) => {
    const checkAndRefreshAccessToken = stub().resolves();
    
    const DropboxAuth = function() {
        this.checkAndRefreshAccessToken = checkAndRefreshAccessToken;
        this.getAccessToken = stub().returns('fresh-access-token');
    };
    
    await dropbox.resolveAccessToken({
        clientId: 'client-id',
        refreshToken: 'refresh-token',
    }, {
        DropboxAuth,
    });
    
    t.calledWithNoArgs(checkAndRefreshAccessToken, 'should check and refresh the access token');
    t.end();
});

test('dropbox: resolveAccessToken: credentials object: constructs DropboxAuth with clientId and refreshToken', async (t) => {
    let passed;
    
    const DropboxAuth = function(options) {
        passed = options;
        this.checkAndRefreshAccessToken = stub().resolves();
        this.getAccessToken = stub().returns('fresh-access-token');
    };
    
    await dropbox.resolveAccessToken({
        clientId: 'client-id',
        refreshToken: 'refresh-token',
    }, {
        DropboxAuth,
    });
    
    const expected = {
        clientId: 'client-id',
        refreshToken: 'refresh-token',
    };
    
    t.deepEqual(passed, expected, 'should construct DropboxAuth with clientId and refreshToken');
    t.end();
});

test('dropbox: remove: credentials object', async (t) => {
    const promise = stub().resolves('hello');
    const filesDeleteV2 = stub().returns(promise);
    
    const Dropbox = function(options) {
        this.options = options;
        this.filesDeleteV2 = filesDeleteV2;
    };
    
    const DropboxAuth = function() {
        this.checkAndRefreshAccessToken = stub().resolves();
        this.getAccessToken = stub().returns('fresh-access-token');
    };
    
    const path = 'hello';
    
    const result = await dropbox.remove({
        clientId: 'client-id',
        refreshToken: 'refresh-token',
    }, path, {
        Dropbox,
        DropboxAuth,
    });
    
    t.equal(result, promise, 'should return result');
    t.end();
});

test('dropbox: remove: credentials object: passes the resolved access token to Dropbox', async (t) => {
    let passed;
    
    const Dropbox = function(options) {
        passed = options;
        this.filesDeleteV2 = stub().resolves();
    };
    
    const DropboxAuth = function() {
        this.checkAndRefreshAccessToken = stub().resolves();
        this.getAccessToken = stub().returns('fresh-access-token');
    };
    
    await dropbox.remove({
        clientId: 'client-id',
        refreshToken: 'refresh-token',
    }, 'hello', {
        Dropbox,
        DropboxAuth,
    });
    
    t.equal(passed.accessToken, 'fresh-access-token', 'should build Dropbox with the resolved access token');
    t.end();
});

test('dropbox: remove: credentials object missing refreshToken is rejected', async (t) => {
    const [e] = await tryToCatch(dropbox.remove, {
        clientId: 'client-id',
    }, 'hello');
    
    t.equal(e.message, 'token should be a string, or a {clientId, refreshToken} object!', 'should throw');
    t.end();
});

test('dropbox: writeFile: credentials object', async (t) => {
    const promise = new Promise((resolve) => resolve('hello'));
    const filesUpload = stub().returns(promise);
    
    const Dropbox = function() {
        this.filesUpload = filesUpload;
    };
    
    const DropboxAuth = function() {
        this.checkAndRefreshAccessToken = stub().resolves();
        this.getAccessToken = stub().returns('fresh-access-token');
    };
    
    const path = '/abc';
    
    const result = await writeFile({
        clientId: 'client-id',
        refreshToken: 'refresh-token',
    }, path, 'hello world', {
        Dropbox,
        DropboxAuth,
    });
    
    t.equal(result, 'hello', 'should return result');
    t.end();
});
