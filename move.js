// The site used to open at http://kinkrules.com. A browser keeps what is saved there apart from
// https://kinkrules.com, so the first visit after the padlock takes the list and the sign-in along.
// After that it starts the app. The data travels behind the # of the address: no server ever sees it.
(function () {
  var OLD = 'http://kinkrules.com', NEW = 'https://kinkrules.com', KEY = 'save.json', MARK = '#move=';

  function start() {
    var s = document.createElement('script');
    s.src = 'flutter_bootstrap.js';
    document.body.appendChild(s);
  }

  // Firebase's own box for the sign-in, opened the way Firebase makes it.
  function box(mode, work) {
    return new Promise(function (done, fail) {
      var r = indexedDB.open('firebaseLocalStorageDb', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('firebaseLocalStorage', { keyPath: 'fbase_key' }); };
      r.onerror = r.onblocked = fail;
      r.onsuccess = function () {
        try {
          var t = r.result.transaction('firebaseLocalStorage', mode), out = work(t.objectStore('firebaseLocalStorage'));
          t.oncomplete = function () { r.result.close(); done(out && out.result); };
          t.onerror = t.onabort = fail;
        } catch (e) { r.result.close(); fail(e); }
      };
    });
  }

  function late(p, ms) {
    return Promise.race([p, new Promise(function (_, no) { setTimeout(no, ms); })]);
  }

  function go(data) {
    var a = document.createElement('a');
    a.href = NEW + '/' + (data ? MARK + encodeURIComponent(JSON.stringify(data)) : '');
    a.referrerPolicy = 'origin'; // how the new address knows that it comes from the old one
    document.body.appendChild(a);
    a.click();
  }

  try {
    if (location.origin === OLD) {
      // Some networks still know the old server for a day or two, and there https shows an error: then stay.
      late(fetch(NEW + '/version.json', { mode: 'no-cors', cache: 'no-store' }), 5000).then(function () {
        var save = localStorage.getItem(KEY);
        if (!save) return go();
        return late(box('readonly', function (s) { return s.getAll(); }), 3000).then(
          function (auth) { go({ save: save, auth: auth || [] }); },
          start // not without the sign-in
        );
      }).catch(start);
    } else if (location.hash.indexOf(MARK) === 0) {
      var data = null;
      try { data = JSON.parse(decodeURIComponent(location.hash.slice(MARK.length))); } catch (e) {}
      history.replaceState(null, '', '/');
      // Only from the old address itself, and never over a list that is already here.
      if (!data || document.referrer !== OLD + '/' || localStorage.getItem(KEY) !== null) return start();
      var put = function () { localStorage.setItem(KEY, data.save); };
      if (!data.auth.length) { put(); return start(); }
      late(box('readwrite', function (s) { data.auth.forEach(function (x) { s.put(x); }); }), 3000).then(put).catch(function () {}).then(start);
    } else {
      start();
    }
  } catch (e) {
    start();
  }
})();
