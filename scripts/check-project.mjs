/**
 * Checks what is written down in more than one place and has to be the same in
 * all of them. None of it breaks a build: a version that was forgotten, a badge
 * for a job that is called otherwise by now, a text that is missing in one of
 * fourteen languages - it is just wrong, until somebody notices.
 *
 *     npm run check:project
 */

import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(join(root, file), "utf8");
const list = (folder, pattern) =>
	readdirSync(join(root, folder))
		.filter((file) => pattern.test(file))
		.map((file) => `${folder}/${file}`);

const { version, scripts, devDependencies } = JSON.parse(read("package.json"));
const wrong = [];

/** Notes it if a file says something else than it should. */
function compare(what, actual, expected) {
	if (actual !== expected) {
		wrong.push(`${what} is ${actual ?? "missing"}, and should be ${expected}`);
	}
}

/** what a pattern finds in a file */
const find = (file, pattern) => pattern.exec(read(file))?.[1];

// the version of the library
compare(
	"the version in docs/manifest.json",
	JSON.parse(read("docs/manifest.json"))["sap.app"].applicationVersion.version,
	version,
);
for (const file of ["README.md", "docs/controller/general/Setup.controller.ts"]) {
	compare(`the version to install in ${file}`, find(file, /"ui5\.touch\.controls": "\^([^"]+)"/), version);
}

// the changelog: the version there is, or the one in the making above it
const releases = [
	...read("docs/model/changelog.ts").matchAll(/version: "([^"]+)",\s+date: "([^"]*)"/g),
].map(([, name, date]) => ({ name, date }));
const current = releases.findIndex(({ name }) => name === version);
if (current < 0 || current > 1) {
	wrong.push(`docs/model/changelog.ts has no entry for ${version} at the top`);
}
releases.forEach(({ name, date }, index) => {
	if (index < current && date !== "") {
		wrong.push(`the changelog has a date for ${name}, which is not the version of the package yet`);
	}
	if (index >= current && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
		wrong.push(`the changelog has no date for ${name}`);
	}
});

// the UI5 release the library is developed on
for (const file of list(".", /^ui5-.*\.yaml$/)) {
	compare(`the UI5 version in ${file}`, find(file, /^framework:[^]*?^\s+version: (\S+)/m), devDependencies["@openui5/types"]);
}

// the release the demo has in its build is the last one its header offers
compare(
	"the last UI5 release in docs/index.html",
	JSON.parse(find("docs/index.html", /const releases = (\[[^\]]+\])/)).at(-1),
	devDependencies["@openui5/types"].split(".").slice(0, 2).join("."),
);

// the older releases of UI5 have these variables only because the demo asks for them
const provided = find("docs/model/ui5.ts", /const THEME_VARIABLES = \[([^\]]+)\]/).match(/\w+/g);
for (const [, name] of read("docs/css/style.css").matchAll(/var\(--(sap\w+)\)/g)) {
	if (!provided.includes(name)) {
		wrong.push(`docs/model/ui5.ts does not provide --${name}, which docs/css/style.css uses`);
	}
}

// a badge is looked up by the name of its job, and is grey without it
const workflow = read(".github/workflows/ci.yml");
const jobs = [...workflow.matchAll(/^ {4}name: (.+)$/gm)].flatMap(([, name]) => {
	const placeholder = /\$\{\{ matrix\.(\w+)(?:\.\w+)? \}\}/.exec(name);
	if (!placeholder) {
		return [name];
	}
	const values =
		placeholder[1] === "ui5"
			? JSON.parse(spawnSync(process.execPath, [join(root, "scripts/ui5-versions.mjs")], { encoding: "utf8" }).stdout).map((ui5) => ui5.name)
			: new RegExp(`^ {8}${placeholder[1]}: \\[(.+)\\]$`, "m").exec(workflow)[1].split(", ");
	return values.map((value) => name.replace(placeholder[0], value));
});
const badges = [...read("README.md").matchAll(/nameFilter=([^&"]+)/g)].map(([, name]) =>
	decodeURIComponent(name),
);
for (const badge of badges) {
	if (!jobs.includes(badge)) {
		wrong.push(`the README has a badge for "${badge}", which is no job of ci.yml`);
	}
}
for (const job of jobs) {
	if (job.startsWith("UI tests on UI5") && !badges.includes(job)) {
		wrong.push(`the README has no badge for "${job}"`);
	}
}

// a script the README does not know is one nobody finds
for (const script of Object.keys(scripts)) {
	const isInternal = /^(pre|prepare$)/.test(script);
	const isOneOfMany = script.startsWith("start:test:");
	if (!isInternal && !isOneOfMany && !read("README.md").includes(script === "test" ? "`npm test`" : `npm run ${script}\``)) {
		wrong.push(`the README does not mention npm run ${script}`);
	}
}

// the texts, in all languages
const keysOf = (file) =>
	read(file)
		.split(/\r?\n/)
		.filter((line) => /^[^#=\s][^=]*=/.test(line))
		.map((line) => line.slice(0, line.indexOf("=")).trim());
const placeholdersOf = (file) =>
	Object.fromEntries(
		read(file)
			.split(/\r?\n/)
			.filter((line) => /^[^#=\s][^=]*=/.test(line))
			.map((line) => [
				line.slice(0, line.indexOf("=")).trim(),
				[...new Set(line.match(/\{\d+\}/g) ?? [])].sort().join(),
			]),
	);
for (const [folder, base] of [
	["src", "messagebundle"],
	["docs/i18n", "i18n"],
]) {
	const original = `${folder}/${base}.properties`;
	const keys = keysOf(original);
	const placeholders = placeholdersOf(original);

	for (const file of list(folder, new RegExp(`^${base}.*\\.properties$`))) {
		const there = keysOf(file);
		const translated = placeholdersOf(file);
		for (const key of keys.filter((one) => !there.includes(one))) {
			wrong.push(`${file} has no text for ${key}`);
		}
		for (const key of there.filter((one) => !keys.includes(one))) {
			wrong.push(`${file} has a text for ${key}, which ${original} does not have`);
		}
		for (const key of there.filter((one, index) => there.indexOf(one) !== index)) {
			wrong.push(`${file} has two texts for ${key}`);
		}
		for (const key of keys.filter((one) => there.includes(one))) {
			if (placeholders[key] !== translated[key]) {
				wrong.push(`${file} has other placeholders in ${key} than ${original}`);
			}
		}
	}
}

// every control is described where people look for it
const controls = /controls: \[([^\]]+)\]/.exec(read("src/library.ts"))[1].match(/ui5\.touch\.controls\.\w+/g);
for (const name of controls.map((control) => control.split(".").pop())) {
	if (name !== "KeyboardBase" && !read("README.md").includes(`\`tc:${name}\``)) {
		wrong.push(`the README does not mention tc:${name}`);
	}
}

if (wrong.length > 0) {
	console.error(wrong.map((line) => `✖ ${line}`).join("\n"));
	process.exitCode = 1;
} else {
	console.log(
		`✓ version ${version}, ${releases.length} releases, ${badges.length} badges, ${controls.length} controls and all texts fit together`,
	);
}
