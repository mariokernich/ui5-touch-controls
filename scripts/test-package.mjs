/**
 * Installs the package the way it goes to npm, into apps that are set up as
 * the README says, and looks whether they work.
 *
 *     npm run test:package
 *
 * Every other test runs on the sources. This one finds what only an app gets to
 * see: a file that is missing in the package, a type that does not fit, a
 * ui5.yaml the app cannot do anything with.
 *
 * - an app in JavaScript, which has nothing but the UI5 Tooling: served on the
 *   newest and on the oldest UI5 release, and built with all it depends on
 * - an app in TypeScript, with ui5-tooling-transpile: checked and served
 */

import { spawn } from "node:child_process";
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { devDependencies, scripts, name: PACKAGE, version } = require("../package.json");
const { NAMES } = require("../e2e/device");

const NEWEST = devDependencies["@openui5/types"];
const OLDEST = /--framework-version (\S+)/.exec(scripts["start:test:1.102"])[1];
const UI5 = join(root, "node_modules/@ui5/cli/bin/ui5.cjs");
const TSC = join(root, "node_modules/typescript/bin/tsc");

/** is no control on its own */
const controls = NAMES.filter((name) => name !== "KeyboardBase");

const folder = mkdtempSync(join(tmpdir(), "ui5-touch-package-"));

/** Runs a command to its end; its output is only of interest if it fails. */
function run(command, args, cwd) {
	return new Promise((done, fail) => {
		let log = "";
		const running = spawn(command, args, { cwd });
		running.stdout.on("data", (chunk) => (log += chunk));
		running.stderr.on("data", (chunk) => (log += chunk));
		running.on("close", (status) => {
			if (status === 0) {
				done(log);
			} else {
				fail(new Error(`${command} ${args.join(" ")} failed:\n${log}`));
			}
		});
	});
}

const write = (app, file, content) => {
	mkdirSync(dirname(join(app, file)), { recursive: true });
	writeFileSync(
		join(app, file),
		typeof content === "string" ? content : JSON.stringify(content, null, "\t"),
	);
};

/** An app with every control on its only page, and the package installed. */
async function createApp(kind, tarball) {
	const app = join(folder, kind);
	const isTyped = kind === "typescript";

	write(app, "package.json", {
		name: "trial.app",
		version: "1.0.0",
		private: true,
		dependencies: { [PACKAGE]: `file:${tarball}` },
	});
	await run("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund"], app);

	write(
		app,
		"ui5.yaml",
		`specVersion: "4.0"
metadata:
  name: trial.app
type: application
framework:
  name: OpenUI5
  version: ${NEWEST}
  libraries:
    - name: sap.m
    - name: sap.ui.core
    - name: themelib_sap_horizon
${
	isTyped
		? `builder:
  customTasks:
    - name: ui5-tooling-transpile-task
      afterTask: replaceVersion
server:
  customMiddleware:
    - name: ui5-tooling-transpile-middleware
      afterMiddleware: compression
      configuration:
        transpileDependencies: true
`
		: ""
}`,
	);
	write(app, "webapp/manifest.json", {
		_version: "1.42.0",
		"sap.app": {
			id: "trial.app",
			type: "application",
			applicationVersion: { version: "1.0.0" },
		},
		"sap.ui5": {
			rootView: { viewName: "trial.app.view.Main", type: "XML", async: true, id: "main" },
			dependencies: { minUI5Version: "1.102", libs: { "sap.m": {}, [PACKAGE]: {} } },
		},
	});
	write(
		app,
		"webapp/view/Main.view.xml",
		`<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns:tc="${PACKAGE}" controllerName="trial.app.controller.Main">
${controls.map((name) => `\t<tc:${name} id="${name}" />`).join("\n")}
</mvc:View>
`,
	);
	write(
		app,
		"webapp/index.html",
		`<!DOCTYPE html>
<html>
	<head>
		<meta charset="utf-8" />
		<link rel="icon" href="data:," />
		<title>Trial</title>
		<script
			id="sap-ui-bootstrap"
			src="resources/sap-ui-core.js"
			data-sap-ui-theme="sap_horizon"
			data-sap-ui-async="true"
			data-sap-ui-resourceroots='{ "trial.app": "./" }'
			data-sap-ui-oninit="module:sap/ui/core/ComponentSupport"
			data-sap-ui-compatVersion="edge"
		></script>
	</head>
	<body class="sapUiBody">
		<div data-sap-ui-component data-name="trial.app" data-id="container"></div>
	</body>
</html>
`,
	);

	if (isTyped) {
		write(
			app,
			"webapp/Component.ts",
			`import UIComponent from "sap/ui/core/UIComponent";

/** @namespace trial.app */
export default class Component extends UIComponent {
	static metadata = { manifest: "json", interfaces: ["sap.ui.core.IAsyncContentCreation"] };
}
`,
		);
		// every class is used, so the types of all of them have to be there
		write(
			app,
			"webapp/controller/Main.controller.ts",
			`import Controller from "sap/ui/core/mvc/Controller";
${controls.map((name) => `import ${name} from "ui5/touch/controls/${name}";`).join("\n")}
import { SizeMode } from "ui5/touch/controls/library";

/** @namespace trial.app.controller */
export default class Main extends Controller {
	onInit(): void {
		const button = this.byId("Button") as Button;
		button.setText("Confirm").setSize(SizeMode.XL).attachPress(this.onPress, this);
	}

	private onPress(): void {
		const all = [${controls.join(", ")}];
		new Input({ value: "Halo", liveChange: (event) => event.getParameter("value") }).destroy();
		// @ts-expect-error there is no such size, and the types have to know
		new Input({ size: "Huge" }).setSize("Huge");
		all.forEach((control) => control.getMetadata());
	}
}
`,
		);
		write(app, "tsconfig.json", {
			compilerOptions: {
				target: "es2023",
				module: "es2022",
				moduleResolution: "bundler",
				strict: true,
				noEmit: true,
				// the declarations of the package are what is checked here
				skipLibCheck: false,
				lib: ["es2023", "dom"],
				types: ["@openui5/types", "ui5.touch.controls"],
				paths: { "trial/app/*": ["./webapp/*"] },
				rootDir: "./webapp",
			},
			include: ["./webapp/**/*"],
		});

		const { dependencies } = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
		const tools = ["@openui5/types", "ui5-tooling-transpile"];
		write(app, "package.json", {
			name: "trial.app",
			version: "1.0.0",
			dependencies,
			devDependencies: Object.fromEntries(tools.map((tool) => [tool, "*"])),
		});
		for (const tool of tools) {
			mkdirSync(dirname(join(app, "node_modules", tool)), { recursive: true });
			symlinkSync(
				join(root, "node_modules", tool),
				join(app, "node_modules", tool),
				"junction",
			);
		}
	} else {
		write(
			app,
			"webapp/Component.js",
			`sap.ui.define(["sap/ui/core/UIComponent"], (UIComponent) =>
	UIComponent.extend("trial.app.Component", {
		metadata: { manifest: "json", interfaces: ["sap.ui.core.IAsyncContentCreation"] },
	}),
);
`,
		);
		write(
			app,
			"webapp/controller/Main.controller.js",
			`sap.ui.define(["sap/ui/core/mvc/Controller"], (Controller) =>
	Controller.extend("trial.app.controller.Main", {}),
);
`,
		);
	}

	return app;
}

/** What is wrong with the app at an address: nothing, hopefully. */
async function visit(browser, url) {
	// a language the library has texts in, so nothing is asked for in vain
	const page = await browser.newPage({ locale: "de" });
	const wrong = [];

	page.on("response", (response) => {
		// the build of an app does not make this file, and UI5 does without it
		if (response.status() >= 400 && !response.url().endsWith("/sap-ui-version.json")) {
			wrong.push(`${response.status()} ${response.url()}`);
		}
	});
	page.on("pageerror", (error) => wrong.push(String(error)));
	await page.goto(url);

	const missing = await page
		.waitForFunction(
			(names) => names.every((name) => document.querySelector(`[id$="---main--${name}"]`)),
			controls,
			{ timeout: 30000 },
		)
		.then(
			() => undefined,
			() =>
				page.evaluate((names) => {
					const missing = names.filter(
						(name) => !document.querySelector(`[id$="---main--${name}"]`),
					);
					return `not shown: ${missing.join(", ")}`;
				}, controls),
		);
	if (missing) {
		wrong.push(missing);
	}

	// a text that is not translated says its key, an icon without its font a box
	const { hasStyles, hasFont, text } = await page.evaluate(async () => {
		const button = document.querySelector('[id$="---main--Button"]');
		await document.fonts.ready;
		return {
			hasStyles: button ? getComputedStyle(button).borderRadius !== "0px" : false,
			hasFont: [...document.fonts].some((font) => font.family.includes("ui5-touch-controls")),
			text: document.body.innerText,
		};
	});
	if (!hasStyles) {
		wrong.push("the controls have no styles");
	}
	if (!hasFont) {
		wrong.push("the icon font is not there");
	}
	if (/\b[A-Z]+(_[A-Z]+)+\b/.test(text)) {
		wrong.push(`a text is not translated: ${text}`);
	}
	await page.close();

	return wrong;
}

/** Serves an app with the UI5 Tooling while it is looked at. */
async function visitServed(browser, app, port, ui5) {
	const server = spawn(
		process.execPath,
		[UI5, "serve", "--port", String(port), "--framework-version", ui5],
		{ cwd: app },
	);
	let log = "";
	server.stdout.on("data", (chunk) => (log += chunk));
	server.stderr.on("data", (chunk) => (log += chunk));

	try {
		const url = `http://localhost:${port}/index.html`;
		const end = Date.now() + 600000;
		while (!(await fetch(url).catch(() => undefined))?.ok) {
			if (server.exitCode !== null || Date.now() > end) {
				return [`the app is not served: ${log}`];
			}
			await new Promise((done) => setTimeout(done, 300));
		}
		return await visit(browser, url);
	} finally {
		server.kill();
	}
}

const TYPES = {
	".css": "text/css",
	".html": "text/html",
	".js": "text/javascript",
	".json": "application/json",
	".svg": "image/svg+xml",
};

/** Serves the built app as any web server does, with nothing but its files. */
async function visitBuilt(browser, app, port) {
	await run(process.execPath, [UI5, "build", "--all", "--clean-dest"], app);

	const server = createServer((request, response) => {
		const file = join(app, "dist", decodeURIComponent(new URL(request.url, "http://app").pathname));
		if (existsSync(file) && extname(file)) {
			response.writeHead(200, {
				"content-type": TYPES[extname(file)] ?? "application/octet-stream",
			});
			response.end(readFileSync(file));
		} else {
			response.writeHead(404);
			response.end();
		}
	});
	await new Promise((done) => server.listen(port, done));

	try {
		return await visit(browser, `http://localhost:${port}/index.html`);
	} finally {
		server.closeAllConnections();
		server.close();
	}
}

/** What the package has to have in it, whatever an app does with it. */
function checkFiles(app) {
	const library = join(app, "node_modules", PACKAGE, "dist/resources/ui5/touch/controls");
	const themes = readdirSync(join(root, "src/themes"), { withFileTypes: true })
		.filter((entry) => entry.isDirectory() && entry.name !== "base")
		.map((entry) => entry.name);
	const texts = readdirSync(join(root, "src")).filter((file) => file.endsWith(".properties"));
	const needed = [
		"library.js",
		"library-preload.js",
		"manifest.json",
		...texts,
		...controls.flatMap((name) => [`${name}.js`, `${name}.d.ts`]),
		...themes.flatMap((theme) => [
			`themes/${theme}/library.css`,
			`themes/${theme}/library-RTL.css`,
			`themes/${theme}/library-parameters.json`,
		]),
	];

	return needed
		.filter((file) => !existsSync(join(library, file)))
		.map((file) => `not in the package: ${file}`);
}

/** What does not fit in the types of the package, or in what the app does with them. */
async function checkTypes(app) {
	const log = await run(process.execPath, [TSC, "--project", app], app).then(
		() => "",
		(error) => error.message,
	);

	// those in the types of UI5 are none of ours
	return log
		.split("\n")
		.filter((line) => /\berror TS\d+: /.test(line) && !/@(openui5|types)[/+]/.test(line));
}

const results = {};
const browser = await chromium.launch({ channel: "chrome" });

try {
	await run("npm", ["pack", "--pack-destination", folder], root);
	const tarball = join(folder, `${PACKAGE}-${version}.tgz`);
	const [javascript, typescript] = await Promise.all(
		["javascript", "typescript"].map((kind) => createApp(kind, tarball)),
	);
	// a folder for each, the UI5 Tooling writes into it
	const built = join(folder, "built");
	cpSync(javascript, built, { recursive: true });

	const checks = {
		"the files of the package": () => checkFiles(javascript),
		"the types": () => checkTypes(typescript),
		[`an app in JavaScript on UI5 ${NEWEST}`]: () => visitServed(browser, javascript, 8201, NEWEST),
		[`an app in JavaScript on UI5 ${OLDEST}`]: () => visitServed(browser, javascript, 8202, OLDEST),
		"an app in JavaScript, built with all it needs": () => visitBuilt(browser, built, 8203),
		[`an app in TypeScript on UI5 ${NEWEST}`]: () => visitServed(browser, typescript, 8204, NEWEST),
	};

	await Promise.all(
		Object.entries(checks).map(async ([name, check]) => {
			try {
				results[name] = await check();
			} catch (error) {
				results[name] = [error.message];
			}
		}),
	);
} finally {
	await browser.close();
	rmSync(folder, { recursive: true, force: true });
}

for (const [name, wrong] of Object.entries(results)) {
	console.log(`${wrong.length === 0 ? "✓" : "✖"} ${name}`);
	for (const line of wrong) {
		console.log(`    ${line.split("\n").join("\n    ")}`);
	}
}
process.exitCode = Object.values(results).some((wrong) => wrong.length > 0) ? 1 : 0;
