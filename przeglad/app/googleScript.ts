// Skrypt do wklejenia w Google Ads (Narzędzia, Działania zbiorcze, Skrypty). Działa na koncie menedżera i na zwykłym koncie.
export const googleScript = (url: string, key: string) => `// Przegląd lejków: wysyła dzienne podsumowanie kampanii do aplikacji.
const URL = ${JSON.stringify(url)};
const KEY = ${JSON.stringify(key)};
const LEAD = ['SUBMIT_LEAD_FORM', 'PHONE_CALL_LEAD', 'CONTACT', 'SIGNUP', 'IMPORTED_LEAD', 'QUALIFIED_LEAD', 'BOOK_APPOINTMENT', 'REQUEST_QUOTE'];
const SALE = ['PURCHASE', 'CONVERTED_LEAD'];

function main() {
  const out = {};
  if (typeof AdsManagerApp !== 'undefined') {
    const accounts = AdsManagerApp.accounts().get();
    while (accounts.hasNext()) {
      AdsManagerApp.select(accounts.next());
      collect(out);
    }
  } else {
    collect(out);
  }
  const res = UrlFetchApp.fetch(URL, {
    method: 'POST',
    contentType: 'application/json',
    headers: { 'x-key': KEY },
    payload: JSON.stringify({ campaigns: Object.keys(out).map(function (k) { return out[k]; }) }),
  });
  Logger.log(res.getContentText());
}

function collect(out) {
  const account = AdsApp.currentAccount();
  const zone = account.getTimeZone();
  const now = new Date();
  const from = Utilities.formatDate(new Date(now.getFullYear(), now.getMonth() - 5, 1, 12), zone, 'yyyy-MM-01');
  const to = Utilities.formatDate(now, zone, 'yyyy-MM-dd');
  const range = " WHERE segments.date BETWEEN '" + from + "' AND '" + to + "'";

  const list = AdsApp.search("SELECT campaign.id, campaign.name, campaign.status FROM campaign WHERE campaign.status != 'REMOVED'");
  while (list.hasNext()) {
    const c = list.next().campaign;
    out[c.id] = { id: String(c.id), name: c.name, status: c.status, account: account.getName(), currency: account.getCurrencyCode(), months: {} };
  }
  const month = function (row) {
    const c = out[row.campaign.id];
    if (!c) return null;
    const m = row.segments.month.slice(0, 7);
    return (c.months[m] = c.months[m] || { views: 0, clicks: 0, spend: 0, leads: 0, conv: 0 });
  };
  const nums = AdsApp.search('SELECT campaign.id, segments.month, metrics.impressions, metrics.clicks, metrics.cost_micros FROM campaign' + range);
  while (nums.hasNext()) {
    const r = nums.next();
    const m = month(r);
    if (!m) continue;
    m.views += Number(r.metrics.impressions) || 0;
    m.clicks += Number(r.metrics.clicks) || 0;
    m.spend += (Number(r.metrics.costMicros) || 0) / 1e6;
  }
  const conv = AdsApp.search('SELECT campaign.id, segments.month, segments.conversion_action_category, metrics.conversions FROM campaign' + range);
  while (conv.hasNext()) {
    const r = conv.next();
    const m = month(r);
    if (!m) continue;
    const kind = r.segments.conversionActionCategory;
    if (LEAD.indexOf(kind) >= 0) m.leads += Number(r.metrics.conversions) || 0;
    if (SALE.indexOf(kind) >= 0) m.conv += Number(r.metrics.conversions) || 0;
  }
}
`;
