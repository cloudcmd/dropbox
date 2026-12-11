'use strict';

const {tryCatch} = require('try-catch');
const mockRequire = require('mock-require');

const {test, stub} = require('supertape');

const stringToStream = require('string-to-stream');
const pullout = require('pullout');

const {tryToCatch} = require('try-to-catch');
const dropbox = require('..');

const {stopAll, reRequire} = mockRequire;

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
    
    mockRequire('dropboxify', dropboxify);
    
    const {readDir} = reRequire('..');
    
    await readDir('token', path);
    
    const args = ['token', '/', {}];
    
    stopAll();
    
    t.calledWith(dropboxify, args, 'should call dropboxify');
    t.end();
});

test('dropbox: read: dropboxify: call: options', async (t) => {
    const path = '/';
    const dropboxify = stub(resolve);
    
    mockRequire('dropboxify', dropboxify);
    
    const {readDir} = reRequire('..');
    await readDir('token', path, {raw: true}, stub());
    
    const args = ['token', '/', {
        raw: true,
    }];
    
    stopAll();
    
    t.calledWith(dropboxify, args, 'should call dropboxify');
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
    
    mockRequire('dropbox-stream', {
        createDropboxUploadStream,
    });
    
    const token = 'token';
    const path = '/hello';
    const chunkSize = 1_024_000;
    const autorename = false;
    const mode = 'overwrite';
    
    const {createWriteStream} = reRequire('..');
    
    createWriteStream(token, path);
    
    const expected = {
        token,
        path,
        chunkSize,
        mode,
        autorename,
    };
    
    stopAll();
    
    t.calledWith(createDropboxUploadStream, [expected], 'should call createDropboxUploadStream');
    t.end();
});

test('dropbox: createWriteStream: result', async (t) => {
    const str = 'hello';
    const createDropboxUploadStream = stub().returns(stringToStream(str));
    
    mockRequire('dropbox-stream', {
        createDropboxUploadStream,
    });
    
    const token = 'token';
    const filepath = '/hello';
    const {createWriteStream} = reRequire('../lib/dropbox');
    
    const stream = createWriteStream(token, filepath);
    
    const data = await pullout(stream);
    stopAll();
    
    t.equal(data, str);
    t.end();
});

test('dropbox: createReadStream: no token', (t) => {
    const [error] = tryCatch(dropbox.createWriteStream);
    
    t.equal(error.message, 'token should be a string!', 'should throw when no token');
    t.end();
});

test('dropbox: createReadStream: no path', (t) => {
    const [error] = tryCatch(dropbox.createWriteStream, 'token');
    
    t.equal(error.message, 'path should be a string!', 'should throw when no path');
    t.end();
});

test('dropbox: createReadStream: createDropboxDownloadStream', (t) => {
    const createDropboxDownloadStream = stub();
    
    mockRequire('dropbox-stream', {
        createDropboxDownloadStream,
    });
    
    const token = 'token';
    const path = '/hello';
    
    const {createReadStream} = reRequire('../lib/dropbox');
    
    createReadStream(token, path);
    
    const expected = {
        token,
        path,
    };
    
    stopAll();
    
    t.calledWith(createDropboxDownloadStream, [expected], 'should call createDropboxUploadStream');
    t.end();
});

test('dropbox: createReadStream: result', async (t) => {
    const str = 'hello';
    const createDropboxDownloadStream = stub().returns(stringToStream(str));
    
    mockRequire('dropbox-stream', {
        createDropboxDownloadStream,
    });
    
    const token = 'token';
    const path = '/hello';
    
    const {createReadStream} = reRequire('../lib/dropbox');
    const stream = createReadStream(token, path);
    const data = await pullout(stream, 'string');
    
    stopAll();
    
    t.equal(data, str);
    t.end();
});

test('dropbox: writeFile: no args', async (t) => {
    const [e] = await tryToCatch(writeFile);
    
    t.equal(e.message, 'token should be a string!', 'should throw');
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
    
    mockRequire('dropbox', {
        Dropbox,
    });
    
    const path = 'abc';
    const contents = null;
    const {writeFile} = reRequire('..');
    
    const [e] = await tryToCatch(writeFile, 'token', path, contents);
    stopAll();
    
    t.equal(e.message, error, 'should return error');
    t.end();
});

test('dropbox: writeFile: no contents', async (t) => {
    const promise = new Promise((resolve) => resolve('hello'));
    
    const filesUpload = stub().returns(promise);
    
    const Dropbox = function() {
        this.filesUpload = filesUpload;
    };
    
    mockRequire('dropbox', {
        Dropbox,
    });
    
    const path = '/abc';
    const {writeFile} = reRequire('..');
    
    const file = {
        path,
        contents: '',
        mode: {
            '.tag': 'overwrite',
        },
    };
    
    await writeFile('token', path);
    stopAll();
    
    t.calledWith(filesUpload, [file], 'should call filesGetTemporaryLink');
    t.end();
});

test('dropbox: writeFile', async (t) => {
    const promise = new Promise((resolve) => resolve('hello'));
    
    const filesUpload = stub().returns(promise);
    
    const Dropbox = function() {
        this.filesUpload = filesUpload;
    };
    
    mockRequire('dropbox', {
        Dropbox,
    });
    
    const path = '/abc';
    const contents = 'hello world';
    const {writeFile} = reRequire('..');
    
    const file = {
        path,
        contents,
        mode: {
            '.tag': 'overwrite',
        },
    };
    
    await writeFile('token', path, contents);
    stopAll();
    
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
        fetch: getFetch,
        Dropbox,
    });
    
    const args = [{
        path,
    }];
    
    t.calledWith(filesGetTemporaryLink, args, 'should call filesGetTemporaryLink');
    t.end();
});

test('dropbox: readFile: error', async (t) => {
    const error = Error('Error in call to API function "files/get_temporary_link": request body: path: The root');
    const filesGetTemporaryLink = stub().rejects(error);
    
    const Dropbox = function() {
        this.filesGetTemporaryLink = filesGetTemporaryLink;
    };
    
    mockRequire('node-fetch', getFetch());
    mockRequire('dropbox', {
        Dropbox,
    });
    
    const path = '/abc';
    const {readFile} = reRequire('..');
    
    const [e] = await tryToCatch(readFile, 'token', path);
    
    mockRequire.stop('node-fetch');
    mockRequire.stop('dropbox');
    stopAll();
    
    t.equal(e, error);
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
    
    mockRequire('dropbox', {
        Dropbox,
    });
    
    const {copy} = reRequire('..');
    
    const args = {
        from_path: from,
        to_path: to,
    };
    
    await copy('token', from, to);
    stopAll();
    
    t.calledWith(filesCopyV2, [args], 'should call filesCopyV2');
    t.end();
});

test('dropbox: mkdir', async (t) => {
    const promise = stub().resolves('hello');
    const filesCreateFolderV2 = stub().returns(promise);
    
    const Dropbox = function() {
        this.filesCreateFolderV2 = filesCreateFolderV2;
    };
    
    mockRequire('dropbox', {
        Dropbox,
    });
    
    const path = '/hello';
    const {mkdir} = reRequire('..');
    
    const args = {
        path,
    };
    
    await mkdir('token', path);
    stopAll();
    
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
    
    mockRequire('dropbox', {
        Dropbox,
    });
    
    const path = '/hello';
    const {mkdir} = reRequire('..');
    
    const args = {
        path,
    };
    
    await mkdir('token', path);
    stopAll();
    
    t.calledWith(filesCreateFolderV2, [args], 'should call filesCreateFolderV2');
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
    
    mockRequire('dropbox', {
        Dropbox,
    });
    
    const {move} = reRequire('..');
    
    const args = {
        from_path: from,
        to_path: to,
    };
    
    await move('token', from, to);
    stopAll();
    
    t.calledWith(filesMoveV2, [args], 'should call filesMoveV2');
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
    
    mockRequire('dropbox', {
        Dropbox,
    });
    
    const {move} = reRequire('..');
    
    const [e] = await tryToCatch(move, 'token', from, to);
    stopAll();
    
    t.equal(e, error);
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
    
    mockRequire('dropbox', {
        Dropbox,
    });
    
    const {remove} = reRequire('..');
    const path = 'hello';
    
    const [e] = await tryToCatch(remove, 'token', path);
    stopAll();
    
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
