// Presentation only: no navigation or business click handlers.
(() => {
  const clock = document.getElementById('status-time');
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  let timer;
  function syncClock() {
    const now = new Date();
    clock.textContent = formatter.format(now).replace(/^0/, '');
    clock.dateTime = now.toISOString();
    clearTimeout(timer);
    timer = setTimeout(syncClock, 60000 - now.getTime() % 60000);
  }
  syncClock();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncClock();
  });
})();
