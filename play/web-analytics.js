import {trackPageView} from './page-view-counter.js';
import {setFeatureObserver} from './feature-telemetry.js';
import {startWebMatchAnalytics} from './web-match-analytics.js?v=82c34799ba4aa7';
import {WEB_MATCH_REPORT_ENDPOINT,WEB_COUNTER_ENDPOINT,WEB_GAME_URL,WEB_ANALYTICS_OPTOUT} from './web-analytics-config.js?v=5125b0c54fc3c3';
export const startWebAnalytics=(host=globalThis)=>trackPageView(host,{
 endpoint:WEB_COUNTER_ENDPOINT,page:WEB_GAME_URL,game:'moji-blade',optOut:WEB_ANALYTICS_OPTOUT
});
if(typeof window!=='undefined'){
 startWebAnalytics(window);
 startWebMatchAnalytics(window,{endpoint:WEB_MATCH_REPORT_ENDPOINT,optOut:WEB_ANALYTICS_OPTOUT,observe:setFeatureObserver});
}
