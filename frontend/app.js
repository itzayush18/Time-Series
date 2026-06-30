const { spawn } = require("child_process");

const child = spawn("npx", ["next", "start"], {
  stdio: "inherit",
  shell: true,
  env: {
    ...process.env,
    PORT: process.env.PORT || 3000,
  },
});

child.on("close", (code) => {
  process.exit(code);
});