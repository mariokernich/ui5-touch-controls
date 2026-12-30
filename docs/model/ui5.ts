import Core from "sap/ui/core/Core";
import Parameters from "sap/ui/core/theming/Parameters";

/*
 * What lets the demo run on the UI5 releases the select in its header offers.
 *
 * sap/ui/core/Theming (1.118), sap/base/i18n/Localization (1.116) and
 * sap/ui/core/Lib (1.118) are not imported: a module that is not there fails
 * the page on an older release. They are looked up instead - UI5 loads them
 * itself while it boots - and the Core stands in where they are missing. The
 * library does the same in src/compat.ts.
 */

/** the parts of sap/ui/core/Theming the demo uses */
interface ThemingApi {
	getTheme(): string;
	setTheme(theme: string): void;
	attachApplied(listener: () => void): void;
}

/** the parts of sap/base/i18n/Localization the demo uses */
interface LocalizationApi {
	getLanguage(): string;
	setLanguage(language: string): void;
}

/** the libraries that are loaded, by their name */
type Libraries = Record<string, { version?: string } | undefined>;

/** the parts of the Core of UI5 1.108 that stand in for the three */
interface LegacyCore {
	getConfiguration(): {
		getTheme(): string;
		getLanguage(): string;
		setLanguage(language: string): void;
	};
	applyTheme(theme: string): void;
	attachThemeChanged(listener: () => void): void;
	getLoadedLibraries(): Libraries;
}

/** what index.html leaves for the demo, see there */
interface Releases {
	/** the releases to choose from, oldest first, e.g. <code>1.108</code> */
	all: string[];
	/** the one that is part of the build, and is loaded without a parameter */
	bundled: string;
	/** the one the page runs on */
	current: string;
}

const legacyCore = Core as unknown as LegacyCore;

/** the module of that name if UI5 has loaded it, without loading it */
function loaded<T>(name: string): T | undefined {
	return sap.ui.require(name) as T | undefined;
}

/** the theme that is set */
export function getTheme(): string {
	const theming = loaded<ThemingApi>("sap/ui/core/Theming");

	return theming
		? theming.getTheme()
		: legacyCore.getConfiguration().getTheme();
}

export function setTheme(theme: string): void {
	const theming = loaded<ThemingApi>("sap/ui/core/Theming");

	if (theming) {
		theming.setTheme(theme);
	} else {
		legacyCore.applyTheme(theme);
	}
}

/** says when another theme is on the screen */
export function attachThemeApplied(listener: () => void): void {
	const theming = loaded<ThemingApi>("sap/ui/core/Theming");

	if (theming) {
		theming.attachApplied(listener);
	} else {
		legacyCore.attachThemeChanged(listener);
	}
}

/** the variables of the theme that css/style.css uses */
const THEME_VARIABLES = [
	"sapBackgroundColor",
	"sapContent_LabelColor",
	"sapFontSmallSize",
	"sapGroup_ContentBorderColor",
	"sapLinkColor",
	"sapList_Background",
];

/**
 * Makes the variables of the theme known to the stylesheet of the demo. The
 * newer releases of UI5 write them into the page themselves; on the older ones
 * they are only there to be asked for, and a rule that uses one has no effect.
 */
export function provideThemeVariables(): void {
	const { style } = document.documentElement;
	const write = (values: unknown) => {
		Object.entries((values ?? {}) as Record<string, string>).forEach(
			([name, value]) => {
				style.setProperty(`--${name}`, value);
			},
		);
	};

	// what is left of the theme before
	THEME_VARIABLES.forEach((name) => {
		style.removeProperty(`--${name}`);
	});
	if (
		getComputedStyle(document.documentElement).getPropertyValue(
			`--${THEME_VARIABLES[0]}`,
		)
	) {
		return;
	}

	// nothing is returned while the values are still being loaded, and the
	// callback has them then
	write(Parameters.get({ name: THEME_VARIABLES, callback: write }));
}

/** the language that is set, which may name a region as well */
export function getLanguage(): string {
	const localization = loaded<LocalizationApi>("sap/base/i18n/Localization");

	return (localization ?? legacyCore.getConfiguration()).getLanguage();
}

export function setLanguage(language: string): void {
	const localization = loaded<LocalizationApi>("sap/base/i18n/Localization");

	(localization ?? legacyCore.getConfiguration()).setLanguage(language);
}

/** the version of a library that is loaded */
export function getLibraryVersion(name: string): string | undefined {
	const lib = loaded<{ all(): Libraries }>("sap/ui/core/Lib");

	return (lib ? lib.all() : legacyCore.getLoadedLibraries())[name]?.version;
}

/** the exact version of UI5 the page runs on, e.g. <code>1.120.52</code> */
export function getUi5Version(): string {
	// the libraries of UI5 carry the version of the release they belong to
	return getLibraryVersion("sap.ui.core") ?? "";
}

/** the UI5 releases the demo can be opened on */
export function getUi5Releases(): Releases {
	return (window as unknown as { touchControlsUi5: Releases }).touchControlsUi5;
}

/**
 * The address of the page that is open, on another release of UI5. The theme
 * and the language go along: comparing two releases is what the select is for,
 * and that takes a page that is otherwise the same.
 */
export function getReleaseUrl(release: string): string {
	const url = new URL(window.location.href);

	if (release === getUi5Releases().bundled) {
		url.searchParams.delete("ui5");
	} else {
		url.searchParams.set("ui5", release);
	}
	url.searchParams.set("sap-ui-theme", getTheme());
	url.searchParams.set("sap-ui-language", getLanguage());

	return url.toString();
}

/**
 * Says where highlight.js is. The dev server has it beside UI5, and would look
 * for it on the CDN when that is where UI5 comes from; the build puts it into
 * the library, where it is found without this.
 */
export function provideNpmModules(): void {
	sap.ui.loader.config({
		paths: { "highlight.js": "resources/highlight.js" },
	});
}

/**
 * Makes the navigation of the demo work before UI5 1.121, which is where
 * sap.tnt.NavigationListGroup came in. An item with items of its own is what a
 * group was until then, and it has the properties the view sets on a group.
 * Its items are shown without their icons, as sap.tnt does on that level.
 */
export function provideNavigationListGroup(): void {
	if (Number(getUi5Version().split(".")[1]) < 121) {
		sap.ui.define(
			"sap/tnt/NavigationListGroup",
			["sap/tnt/NavigationListItem"],
			(NavigationListItem: unknown) => NavigationListItem,
		);
	}
}
