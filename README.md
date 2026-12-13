# Dropbox [![License][LicenseIMGURL]][LicenseURL] [![NPM version][NPMIMGURL]][NPMURL] [![Build Status][BuildStatusIMGURL]][BuildStatusURL] [![Coverage Status][CoverageIMGURL]][CoverageURL]

[NPMIMGURL]: https://img.shields.io/npm/v/@cloudcmd/dropbox.svg?style=flat
[LicenseIMGURL]: https://img.shields.io/badge/license-MIT-317BF9.svg?style=flat
[NPMURL]: https://npmjs.org/package/@cloudcmd/dropbox "npm"
[BuildStatusURL]: https://github.com/cloudcmd/dropbox/actions?query=workflow%3A%22Node+CI%22 "Build Status"
[BuildStatusIMGURL]: https://github.com/cloudcmd/dropbox/workflows/Node%20CI/badge.svg
[LicenseURL]: https://tldrlegal.com/license/mit-license "MIT License"
[CoverageURL]: https://coveralls.io/github/cloudcmd/dropbox?branch=master
[CoverageIMGURL]: https://coveralls.io/repos/cloudcmd/dropbox/badge.svg?branch=master&service=github

Dropbox files and folders CRUD.

## Install

```
npm i @cloudcmd/dropbox --save
```

## API

All functions requires a token as first parameter. Two shapes are accepted:

- a plain [access token](https://blogs.dropbox.com/developers/2014/05/generate-an-access-token-for-your-own-account/) `string`, used as is. Dropbox access tokens of this kind expire after a few hours, so this shape is best for short-lived scripts.
- a `{clientId, refreshToken}` object, for a long-lived connection. `readFile`, `writeFile`, `mkdir`, `copy`, `move`, `remove`, `createReadStream` and `createWriteStream` accept this shape directly: they resolve a fresh access token from it on every call, through [`resolveAccessToken`](#resolveaccesstokentoken-overrides). `readDir` still requires a plain `string` token; call `resolveAccessToken` yourself first to use a `{clientId, refreshToken}` object with it.

### resolveAccessToken(token[, overrides])

- **token** - `string`, returned unchanged, or `{clientId, refreshToken}`, exchanged for a fresh access token
- **overrides** - `object`, can contain `DropboxAuth` to override the `DropboxAuth` class from the `dropbox` package

#### Example

```js
import {resolveAccessToken} from '@cloudcmd/dropbox';

const accessToken = await resolveAccessToken({
    clientId: 'client-id',
    refreshToken: 'refresh-token',
});
```

### readDir(token, path[, options])

- **token** - `string`
- **path** - `string`
- **options** - `object` can contain:
  - `sort` - sort by: name, size, date
  - `order` - "asc" or "desc" for ascending and descending order (default: "asc")
  - `type` - when "raw" returns not formatted result

#### Example

```js
import {readDir} from '@cloudcmd/dropbox';

const sort = 'size';
const order = 'desc';
const token = 'token';
const path = '/';
const type = 'raw';

const files = await readDir(token, path, {
    type,
    sort,
    order,
});

console.log(files);

// outputs
({
    path: '/',
    files: [{
        name: 'dropbox.js',
        size: 4735,
        date: 1_377_248_899_000,
        owner: 0,
        mode: 0,
    }, {
        name: 'readify.js',
        size: 3735,
        date: 1_377_248_899_000,
        owner: 0,
        mode: 0,
    }],
});
```

### readFile(token, path)

- **token** - `string`, or `{clientId, refreshToken}` (see [resolveAccessToken](#resolveaccesstokentoken-overrides))
- **path** - path to file

#### Example

```js
import {readFile} from '@cloudcmd/dropbox';

const readStream = await readFile(token, '/dropbox.html');
readStream.pipe(process.stdout);
```

### writeFile(token, path, contents)

- **token** - `string`, or `{clientId, refreshToken}` (see [resolveAccessToken](#resolveaccesstokentoken-overrides))
- **path** - path to file
- **contents** - contents of a file

#### Example

```js
import {writeFile} from '@cloudcmd/dropbox';

await writeFile(token, '/hello.txt', 'hello');
```

### createWriteStream(token, path[, overrides])

Uploads a file to Dropbox. Talks to the Content API directly (small files go through a single `files/upload` call, larger ones through an `upload_session/start` → `upload_session/append_v2` → `upload_session/finish` sequence) - no `dropbox-stream` dependency.

- **token** - `string`, or `{clientId, refreshToken}` (see [resolveAccessToken](#resolveaccesstokentoken-overrides))
- **path** - path to file
- **overrides** - `object`, can contain `chunkSize` (default `1024000`), `mode` (default `'add'`), `autorename` (default `true`)

Returns a writable stream immediately, same as before. Access token resolution and every API call happen in the background; the stream emits `'metadata'` with the Dropbox file metadata once the upload finishes, and `'error'` with the real Dropbox API error message (not just an HTTP status code) if anything fails.

#### Example

```js
import {createReadStream} from 'node:fs';
import {createWriteStream} from '@cloudcmd/dropbox';

const token = 'token';
const path = '/file';

const dropboxStream = createWriteStream(token, path);
const localStream = createReadStream(path);

localStream
    .pipe(dropboxStream)
    .on('error', console.error)
    .on('finish', console.log);
```

### createReadStream(token, path[, overrides])

Downloads a file from Dropbox. Talks to the Content API directly - no `dropbox-stream` dependency.

- **token** - `string`, or `{clientId, refreshToken}` (see [resolveAccessToken](#resolveaccesstokentoken-overrides))
- **path** - path to file
- **overrides** - `object`

Returns a readable stream immediately, same as before. On a non-200 response the stream emits `'error'` with the real Dropbox API error message (not just an HTTP status code).

#### Example

```js
import {createWriteStream} from 'node:fs';
import {createReadStream} from '@cloudcmd/dropbox';

const token = 'token';
const path = '/file';

const dropboxStream = createReadStream(token, path);
const localStream = createWriteStream(path);

dropboxStream
    .pipe(localStream)
    .on('error', console.error)
    .on('finish', console.log);
```

### remove(token, path)

remove file/directory.

- **token** - `string`, or `{clientId, refreshToken}` (see [resolveAccessToken](#resolveaccesstokentoken-overrides))
- **path** - path to file

#### Example

```js
import {remove} from '@cloudcmd/dropbox';

await remove(token, '/fileOrDir');
```

### mkdir(token, path)

create directory.

- **token** - `string`, or `{clientId, refreshToken}` (see [resolveAccessToken](#resolveaccesstokentoken-overrides))
- **path** - `string`

#### Example

```js
import {mkdir} from '@cloudcmd/dropbox';

await mkdir(token, '/dirname');
```

### copy(token, from, to)

Copy file/directory to new location

- **token** - `string`, or `{clientId, refreshToken}` (see [resolveAccessToken](#resolveaccesstokentoken-overrides))
- **from** - path `from`
- **to** - path `to`

#### Example

```js
import {copy} from '@cloudcmd/dropbox';

await copy(token, '/file1', '/file2');
```

### move(token, from, to)

Move file/directory to new location

- **token** - `string`, or `{clientId, refreshToken}` (see [resolveAccessToken](#resolveaccesstokentoken-overrides))
- **from** - path `from`
- **to** - path `to`

#### Example

```js
import {move} from '@cloudcmd/dropbox';

await move(token, '/file1', '/file2');
```

## Related

- [readify](https://github.com/coderaiser/readify "readify") - read directory content with file attributes: size, date, owner, mode
- [flop](https://github.com/coderaiser/flop "flop") - FoLder OPerations
- [dropboxify](https://github.com/coderaiser/dropboxify "dropboxify") - read directory content from dropbox compatible way with `readify`

## License

MIT
