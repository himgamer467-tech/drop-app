/* Drop App SDK v1. Include in your game or mini app: <script src="https://YOUR-DROP-APP/sdk/drop-sdk.js"></script>
   Optionally set data-host="https://YOUR-DROP-APP" on the script tag to restrict who receives messages. */
(function () {
  var host = (document.currentScript && document.currentScript.dataset.host) || "*";
  var pending = {};
  var seq = 0;
  window.addEventListener("message", function (e) {
    if (e.source !== window.parent || (host !== "*" && e.origin !== host)) return;
    var m = e.data;
    if (!m || m.source !== "drop-host" || !pending[m.id]) return;
    m.error ? pending[m.id].reject(new Error(m.error)) : pending[m.id].resolve(m.result);
    delete pending[m.id];
  });
  function call(method, params) {
    return new Promise(function (resolve, reject) {
      if (window.parent === window) return reject(new Error("Not running inside Drop App."));
      var id = "r" + ++seq + "-" + Date.now();
      pending[id] = { resolve: resolve, reject: reject };
      window.parent.postMessage({ source: "drop-sdk", id: id, method: method, params: params || {} }, host);
    });
  }
  window.DropSDK = {
    getProfile: function () { return call("getProfile"); },
    getWalletAddress: function () { return call("getWalletAddress"); },
    submitScore: function (score) { return call("submitScore", { score: Math.floor(score) }); },
  };
})();
