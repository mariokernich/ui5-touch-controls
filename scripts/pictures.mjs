/**
 * Compares what every control looks like, in every state, with what it looks
 * like on main - pixel by pixel.
 *
 *     npm run test:pictures                      # in Chrome
 *     UI5_ENGINE=webkit npm run test:pictures    # in Safari
 *     PICTURES_BASE=v1.8.0 npm run test:pictures # with another state than main
 *
 * No pictures are kept in the repository. A browser draws a letter differently
 * from one release and one operating system to the next, so they would have to
 * be renewed all the time, and one that is renewed without being looked at
 * proves nothing. Both sides are taken here instead: by the same browser, on
 * the same machine, at the same time. Then every single pixel counts.
 *
 * What differs is in coverage/pictures/<browser>/changed: before, after, and
 * where. If that is as it should be, PICTURES_MAY_DIFFER=true lets it pass - the
 * label "look-changed" on a pull request. It lets nothing else pass.
 */

import { spawn, spawnSync } from "node:child_process";
import {
	appendFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const engine = (process.env.UI5_ENGINE || "chrome").toLowerCase();
const pictures = join(root, "coverage", "pictures", engine);
const changed = join(pictures, "changed");
// of its own for every browser, so they can be compared at the same time
const PORTS = { chrome: [8191, 8192], webkit: [8193, 8194], firefox: [8195, 8196] }[engine];
const PORT = { before: PORTS[0], now: PORTS[1] };

/** the library as it is on main, or as it was when this branch left it */
const base = git("merge-base", "HEAD", process.env.PICTURES_BASE ?? "origin/main");

function git(...args) {
	const { status, stdout, stderr } = spawnSync("git", args, { cwd: root, encoding: "utf8" });
	if (status !== 0) {
		throw new Error(`git ${args.join(" ")}: ${stderr}`);
	}
	return stdout.trim();
}

/** Serves the test page of one of the two states. */
async function serve(folder, port) {
	const server = spawn(
		process.execPath,
		[join(root, "node_modules/@ui5/cli/bin/ui5.cjs"), "serve", "--config", "ui5-test.yaml", "--port", String(port)],
		{ cwd: folder, stdio: "ignore" },
	);
	const end = Date.now() + 600000;

	for (;;) {
		const response = await fetch(
			`http://localhost:${port}/test-resources/ui5/touch/controls/test.html`,
		).catch(() => undefined);
		if (response?.ok) {
			return server;
		}
		if (server.exitCode !== null || Date.now() > end) {
			server.kill();
			throw new Error(`the dev server for ${folder} did not come up`);
		}
		await new Promise((done) => setTimeout(done, 500));
	}
}

/** Has the pictures taken - always by the specs of this state, see states.js. */
function take(name) {
	const port = PORT[name];

	return new Promise((done) => {
		let log = "";
		const run = spawn(
			process.execPath,
			[
				join(root, "node_modules/mocha/bin/mocha.js"),
				"--config",
				"e2e/engines/mocharc.cjs",
			],
			{
				cwd: root,
				env: {
					...process.env,
					UI5_ENGINE: engine,
					UI5_PORT: String(port),
					UI5_BASE_URL: `http://localhost:${port}`,
					PICTURES: join(pictures, name),
				},
			},
		);
		run.stdout.on("data", (chunk) => (log += chunk));
		run.stderr.on("data", (chunk) => (log += chunk));
		run.on("close", (status) => done({ status, log }));
	});
}

const read = (file) => PNG.sync.read(readFileSync(file));

/** The number of pixels that differ; writes both and the difference if any do. */
function compare(file) {
	const [before, now] = ["before", "now"].map((name) => read(join(pictures, name, file)));
	const width = Math.max(before.width, now.width);
	const height = Math.max(before.height, now.height);
	// of the same size, or they could not be laid over each other
	const [left, right] = [before, now].map((picture) => {
		const canvas = new PNG({ width, height });
		PNG.bitblt(picture, canvas, 0, 0, picture.width, picture.height, 0, 0);
		return canvas;
	});
	const difference = new PNG({ width, height });
	const count = pixelmatch(left.data, right.data, difference.data, width, height, {
		threshold: 0,
		includeAA: true,
	});

	if (count > 0) {
		const sheet = new PNG({ width: width * 3, height });
		[left, right, difference].forEach((picture, index) => {
			PNG.bitblt(picture, sheet, 0, 0, width, height, width * index, 0);
		});
		mkdirSync(dirname(join(changed, file)), { recursive: true });
		writeFileSync(join(changed, file), PNG.sync.write(sheet));
	}

	return count;
}

/** all pictures of one of the two states, as <theme>/<name>.png */
const list = (name) =>
	existsSync(join(pictures, name))
		? readdirSync(join(pictures, name), { recursive: true }).filter((file) => file.endsWith(".png"))
		: [];

/** For the log, and for the page of the run on GitHub. */
function report(lines) {
	console.log(lines.join("\n"));
	if (process.env.GITHUB_STEP_SUMMARY) {
		appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`);
	}
}

const servers = [];
const worktree = join(mkdtempSync(join(tmpdir(), "ui5-touch-pictures-")), "before");
let isFine;

try {
	rmSync(pictures, { recursive: true, force: true });
	git("worktree", "add", "--detach", worktree, base);
	symlinkSync(join(root, "node_modules"), join(worktree, "node_modules"), "junction");

	servers.push(
		...(await Promise.all([serve(worktree, PORT.before), serve(root, PORT.now)])),
	);
	const [before, now] = await Promise.all([take("before"), take("now")]);

	const taken = list("now");
	const known = new Set(list("before"));
	const isNew = (file) =>
		!existsSync(join(worktree, "src", `${/[^/\\]+$/.exec(file)[0].split("-")[0]}.ts`));
	const missing = taken.filter((file) => !known.has(file) && !isNew(file));
	const differing = taken
		.filter((file) => known.has(file))
		.map((file) => ({ file, count: compare(file) }))
		.filter(({ count }) => count > 0);

	report([
		`## What the controls look like (${engine})`,
		"",
		`${taken.length} pictures, compared with \`${base.slice(0, 7)}\`: ${differing.length} differ, ${taken.filter(isNew).length} are of a new control.`,
		"",
		...differing.map(({ file, count }) => `- \`${file}\`: ${count} pixels`),
		...missing.map((file) => `- \`${file}\`: could not be taken of the state before, which may not know it yet`),
	]);
	if (now.status !== 0) {
		console.log(now.log);
	}
	if (missing.length > 0) {
		console.log(before.log);
	}
	const mayDiffer = process.env.PICTURES_MAY_DIFFER === "true";
	const hasChanged = differing.length > 0 || missing.length > 0;
	if (hasChanged) {
		report([
			"",
			mayDiffer
				? "The changes are approved, with the label `look-changed`."
				: "Look at the pictures: before, after, and where they differ. If this is meant to look like that, put the label `look-changed` on the pull request and run the job again.",
		]);
	}
	// without a single picture of before there was no comparison to approve
	isFine =
		now.status === 0 && taken.length > 0 && known.size > 0 && (!hasChanged || mayDiffer);
} finally {
	for (const server of servers) {
		server.kill();
	}
	// the link first, so nothing goes through it
	const link = resolve(worktree, "node_modules");
	if (existsSync(link)) {
		unlinkSync(link);
	}
	spawnSync("git", ["worktree", "remove", "--force", worktree], { cwd: root });
}

process.exitCode = isFine ? 0 : 1;
