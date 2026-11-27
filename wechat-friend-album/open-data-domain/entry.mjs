import {startOpenDataAlbum} from './index.mjs';
import {catalog,portraits} from './catalog.mjs';

// Source entry for a future native open-data package, not loaded by the HTML demo.
startOpenDataAlbum(wx,wx.getSharedCanvas(),catalog,portraits);
