// Stand-in for a third-party analytics snippet loaded synchronously.
(function () {
  var queue = [];
  window.trailheadAnalytics = {
    track: function (name, data) {
      queue.push({ name: name, data: data, at: Date.now() });
    },
    flush: function () {
      return queue.splice(0, queue.length);
    },
  };
  window.trailheadAnalytics.track('page_view', { path: location.pathname });
})();
