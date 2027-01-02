// Shared KAYAC room API. No requests occur before an explicit match action.
export const FREE_MATCH_BASE_URL=location.origin;
// Shared builds stamp package.json's version into private-room matchmaking.
export const FREE_MATCH_APP_VERSION='4.0.0';

// Match only with clients that apply the same free-match glyph restriction.
export function freeMatchVersion(protocol,physicsVersion){
 const version=protocol+'-webrtc-'+physicsVersion;
 if(!/^[A-Za-z0-9._-]{1,64}$/.test(version))throw new RangeError('Free matchmaking version exceeds the service contract');
 return version;
}

// Keep the complete protocol, native physics and app versions. Short fixed
// separators leave room for the Unity physics suffix within the API's 64 chars.
export function privateRoomVersion(protocol,physicsVersion,appVersion=FREE_MATCH_APP_VERSION){
 const version=protocol+'-r-'+physicsVersion+'-v-'+appVersion;
 if(!/^[A-Za-z0-9._-]{1,64}$/.test(version))throw new RangeError('Room matchmaking version exceeds the service contract');
 return version;
}
