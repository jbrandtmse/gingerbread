# The Gingerbread House

A 3D gingerbread house you can walk around and explore in your browser. It's Christmas Eve and the family is home.

## Run it

Download [`gingerbread-house.html`](gingerbread-house.html) and open it in a desktop browser. It is one self-contained file: nothing to install, and it works offline. It has been tested in Chrome.

| Key | Action |
| --- | --- |
| Arrow keys | Walk and turn |
| Space | Use whatever you're facing (lights, toilets, tub, stove, train, people) |
| Shift | Hurry |
| Drag, or R / F | Look around |
| M | Music on or off |
| H | Help |

Ten Christmas secrets are hidden around the house and yard.

## Build it

```sh
npm install
npm run build
```

This bundles `src/` into `gingerbread-house.html`. The models, textures, music and sound effects are all generated in code, so there are no asset files.

## Credits

Built with [three.js](https://threejs.org) (MIT, see [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)). The carols are traditional tunes in the public domain.
