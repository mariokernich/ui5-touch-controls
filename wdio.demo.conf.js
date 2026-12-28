/**
 * WebdriverIO configuration for the check of the built demo application.
 *
 *     npm run build:demo && npm run test:demo
 *
 * It opens the files in dist/ the way GitHub Pages serves them. The dev server
 * is no stand-in for that: it makes a missing module up on request, so a file
 * the build forgot is only missed once the demo is published.
 */

const { createReadStream } = require("node:fs");
const { stat } = require("node:fs/promises");
const { createServer } = require("node:http");
const { extname, join, normalize, resolve } = require("node:path");

const { config } = require("./wdio.conf.js");

const root = resolve(process.env.DEMO_DIST ?? join(__dirname, "dist"));
const port = Number(process.env.DEMO_PORT ?? 8085);

/** the types a browser insists on; the rest is fine as plain bytes */
const TYPES = {
	".css": "text/css",
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".json": "application/json",
	".svg": "image/svg+xml",
	".woff2": "font/woff2",
};

/** the server of the files, so onComplete can stop it */
let server;

/** Answers with the file that was asked for, or with a 404 like GitHub Pages. */
async function serve(request, response) {
	const { pathname } = new URL(request.url, "http://localhost");
	// normalize resolves every "..", so nothing outside of dist is reached
	const file = join(root, normalize(decodeURIComponent(pathname)));

	try {
		if (!(await stat(file)).isFile()) {
			throw new Error("not a file");
		}
	} catch {
		response.writeHead(404).end();
		return;
	}

	response.writeHead(200, {
		"Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
	});
	createReadStream(file).pipe(response);
}

exports.config = {
	runner: config.runner,
	capabilities: config.capabilities,
	autoXvfb: config.autoXvfb,
	logLevel: config.logLevel,
	framework: config.framework,
	reporters: config.reporters,
	// what breaks one page tends to break them all, and each would be waited for
	mochaOpts: { ...config.mochaOpts, bail: true },
	maxInstances: 1,
	waitforTimeout: 30000,

	specs: ["./e2e/demo/**/*.test.js"],
	baseUrl: `http://localhost:${port}`,

	async onPrepare() {
		server = createServer((request, response) => void serve(request, response));
		await new Promise((done, fail) => {
			server.once("error", fail);
			server.listen(port, done);
		});
	},

	onComplete() {
		server?.close();
		server?.closeAllConnections();
	},
};
