"use strict";

var path = require("path");
var spawnSync = require("child_process").spawnSync;

var files = ["srs.test.js", "storage.test.js", "match.test.js", "content.test.js", "router.test.js", "session.test.js"];
var failed = false;

files.forEach(function (file) {
  var result = spawnSync(process.execPath, [path.join(__dirname, file)], { stdio: "inherit" });
  if (result.status !== 0) failed = true;
});

process.exit(failed ? 1 : 0);
