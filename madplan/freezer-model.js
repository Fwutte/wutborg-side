/* One row represents one batch. Calendar dates follow Copenhagen, even on holiday. */
const Freezer = (() => {
  const localDay = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Copenhagen"});
  const today = () => localDay.format(new Date());
  const display = new Intl.DateTimeFormat("da-DK", {dateStyle:"medium", timeZone:"UTC"});
  const format = day => display.format(new Date(day+"T00:00:00Z"));

  function registered(item) {
    const date = new Date((item.createdAt || "").replace(" ","T")+"Z");
    return Number.isFinite(date.getTime()) ? localDay.format(date) : "";
  }

  function plusMonths(day, months) {
    const date = new Date(day+"T00:00:00Z");
    const month = date.getUTCMonth()+months;
    const last = new Date(Date.UTC(date.getUTCFullYear(),month+1,0)).getUTCDate();
    date.setUTCMonth(month,Math.min(date.getUTCDate(),last));
    return date.toISOString().slice(0,10);
  }

  const defaultMonths = 4;

  function status(item, now=today()) {
    const start = item.frozenOn || registered(item);
    const months = item.months ?? defaultMonths;
    const estimate = !item.frozenOn || item.months == null;
    if (!start || !months) return {start, months, days:Infinity, tone:"none", label:"Vælg dato og holdbarhed"};
    const end = plusMonths(start, months);
    const days = (Date.parse(end)-Date.parse(now))/86400000;
    const tone = days < 14 ? "red" : days <= 60 ? "yellow" : "green";
    const count = Math.abs(days)===1 ? "1 dag" : Math.abs(days)+" dage";
    const text = days<0 ? count+" over mål" : days===0 ? "Måldato i dag" : count+" tilbage";
    return {start, end, months, days, tone, estimate, label:(estimate?"Ca. ":"")+text};
  }

  function oldest(a,b) {
    const day = item => item.frozenOn || registered(item) || "9999-12-31";
    return day(a).localeCompare(day(b)) || (a.createdAt||"").localeCompare(b.createdAt||"") || a.id-b.id;
  }

  return {today,format,registered,plusMonths,defaultMonths,status,oldest};
})();
if (typeof module !== "undefined") module.exports=Freezer;
