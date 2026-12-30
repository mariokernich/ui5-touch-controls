import IconPool from "sap/ui/core/IconPool";
import UIComponent from "sap/ui/core/UIComponent";
import Device from "sap/ui/Device";
import JSONModel from "sap/ui/model/json/JSONModel";
import {
	additionalPages,
	allPages,
	classPages,
	introPages,
	portedPages,
} from "./model/pages";
import {
	ICON_FONT_COLLECTION,
	ICON_FONT_FAMILY,
	iconFontMetadata,
} from "./model/iconFont";
import { getLanguageKey } from "./model/language";
import { getLogoMarkUrl, getLogoUrl } from "./model/theme";
import {
	attachThemeApplied,
	getLibraryVersion,
	getTheme,
	getUi5Releases,
	getUi5Version,
	provideNavigationListGroup,
	provideNpmModules,
	provideThemeVariables,
} from "./model/ui5";

/**
 * Component of the demo application.
 *
 * The application shows every control of the library on its own page. The
 * pages are wired together by the router, the page list lives in
 * {@link module:ui5/touch/controls/demo/model/pages}.
 *
 * @namespace ui5.touch.controls.demo
 */
export default class Component extends UIComponent {
	public static readonly metadata = {
		manifest: "json",
		interfaces: ["sap.ui.core.IAsyncContentCreation"],
	};

	public init(): void {
		// before the root view, which super.init creates
		provideNavigationListGroup();
		provideNpmModules();
		super.init();

		// The icons of the side navigation: one per control, drawn for this
		// demo, so that a page is recognised by its shape rather than by the
		// nearest thing the standard icon font happens to have. Registered
		// before the router runs, because the navigation is built with the
		// first screen.
		//
		// The metadata is handed over inline and the metadataURI left empty:
		// as long as there is a URI to read the metadata from, IconPool reads
		// it from there, and an icon rendered before that answer arrives stays
		// empty for good.
		IconPool.registerFont({
			collectionName: ICON_FONT_COLLECTION,
			fontFamily: ICON_FONT_FAMILY,
			fontURI: sap.ui.require.toUrl("ui5/touch/controls/demo/fonts"),
			metadata: iconFontMetadata(),
			// the typings say object, the implementation reads a URI string
			metadataURI: "" as unknown as object,
			lazy: false,
		});

		// state of the shell: theme, language, version and where the
		// previous/next buttons lead to. The pages read the logo from here too.
		const ui5 = getUi5Releases();
		const app = new JSONModel({
			currentKey: allPages[0].key,
			previousKey: "",
			previousText: "",
			nextKey: "",
			nextText: "",
			theme: getTheme(),
			logo: getLogoUrl(getTheme()),
			logoMark: getLogoMarkUrl(),
			// set from the viewport width by the App controller
			sideExpanded: false,
			// the pages whose keyboard is docked, by their key - see
			// BaseController.followDockedKeyboard
			docked: {},
			language: getLanguageKey(),
			version: this.getVersion(),
			ui5Release: ui5.current,
			ui5Version: getUi5Version(),
			// newest first; the one that runs says which patch it is
			ui5Releases: [...ui5.all].reverse().map((release) => ({
				key: release,
				text: `UI5 ${release === ui5.current ? getUi5Version() : release}`,
			})),
			isPhone: Device.system.phone,
			isTablet: Device.system.tablet,
			isMobile: Device.system.phone || Device.system.tablet,
		});
		this.setModel(app, "app");

		// the theme can also change from outside, e.g. through a URL parameter
		provideThemeVariables();
		attachThemeApplied(() => {
			provideThemeVariables();
			const theme = getTheme();
			app.setProperty("/theme", theme);
			app.setProperty("/logo", getLogoUrl(theme));
		});

		// drives the side navigation
		this.setModel(
			new JSONModel({
				intro: introPages,
				ported: portedPages,
				additional: additionalPages,
				classes: classPages,
			}),
			"pages",
		);

		this.getRouter().initialize();
	}

	/**
	 * Returns the version of the library, for the header.
	 *
	 * The library fills its version from the ${version} placeholder that only
	 * the build replaces - on the dev server it is still the raw placeholder,
	 * and the version of the demo itself is shown instead.
	 */
	private getVersion(): string {
		const version = getLibraryVersion("ui5.touch.controls");

		if (version && !version.includes("$")) {
			return `v${version}`;
		}

		return `v${
			this.getManifestEntry("/sap.app/applicationVersion/version") as string
		}`;
	}
}
