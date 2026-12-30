import type { Select$ChangeEvent } from "sap/m/Select";
import type { SideNavigation$ItemSelectEvent } from "sap/tnt/SideNavigation";
import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import Device from "sap/ui/Device";
import type JSONModel from "sap/ui/model/json/JSONModel";
import type { PageInfo } from "../model/pages";
import { allPages } from "../model/pages";
import BaseController from "./BaseController";
import { ComboBox$ChangeEvent } from "sap/m/ComboBox";
import type {
	SearchField$SearchEvent,
	SearchField$SuggestEvent,
} from "sap/m/SearchField";
import { buildSearchIndex, findPages } from "../model/search";
import { getReleaseUrl, setLanguage, setTheme } from "../model/ui5";

/** where a report ends up, and what the footer links to */
const ISSUE_URL =
	"https://github.com/mariokernich/ui5-touch-controls/issues/new";

/**
 * Controller of the shell: side navigation, theme switch and the
 * previous/next buttons in the header.
 *
 * @namespace ui5.touch.controls.demo.controller
 */
export default class App extends BaseController {
	private model!: JSONModel;
	/** whether the window is wide enough for the side navigation */
	private wide = false;
	/** the pages of the demo as the search in the header sees them */
	private searchIndex: ReturnType<typeof buildSearchIndex> = [];
	/** the page that is shown, so its texts can be written again */
	private selected: { index: number; key: string } | null = null;

	public onInit(): void {
		this.model = this.getOwnerComponent()?.getModel("app") as JSONModel;

		// the index carries translated names and sentences, so it is built
		// again whenever the language changes
		this.fillOnLanguageChange(() => {
			this.searchIndex = buildSearchIndex((key) => this.getText(key));

			// the previous/next buttons, the title of the window and the issue
			// link name the page in the language that is set
			if (this.selected) {
				this.select(this.selected.index, this.selected.key);
			}
		});

		this.getRouter().attachRouteMatched((event) => {
			this.onRouteMatched(event);
		});

		// an unknown hash lands on the NotFound target, which is no page of the
		// navigation - so nothing is selected and there is nowhere to go next
		this.getRouter().attachBypassed(() => {
			this.select(-1, "");
		});

		// Whether the side navigation fits next to the content is a question of
		// the window, not of the device: a narrow window on a desktop has the
		// same problem as a phone, and there the navigation covers the content.
		Device.media.attachHandler(
			(range) => {
				this.applyRange(range.name);
			},
			undefined,
			Device.media.RANGESETS.SAP_STANDARD,
		);
		this.applyRange(
			Device.media.getCurrentRange(Device.media.RANGESETS.SAP_STANDARD).name,
		);
	}

	/**
	 * Expands the side navigation only when there is room for it beside the
	 * content.
	 */
	private applyRange(range: string | undefined): void {
		this.wide = range === "Desktop";
		this.model.setProperty("/sideExpanded", this.wide);
	}

	/**
	 * Keeps the side navigation and the previous/next buttons in sync with the
	 * page the router has just displayed.
	 */
	private onRouteMatched(event: Router$RouteMatchedEvent): void {
		const name = event.getParameter("name") ?? "";
		this.select(
			allPages.findIndex((page) => page.key === name),
			name,
		);
	}

	/**
	 * Marks the page at the given index as the current one.
	 *
	 * @param index position in {@link allPages}, -1 when the page is none of
	 *   them
	 * @param key the route name, used as the key of the navigation item
	 */
	private select(index: number, key: string): void {
		this.selected = { index: index, key: key };

		const previous = index > 0 ? allPages[index - 1] : null;
		const next =
			index >= 0 && index < allPages.length - 1 ? allPages[index + 1] : null;

		this.model.setProperty("/currentKey", index >= 0 ? key : "");
		this.model.setProperty("/previousKey", previous?.key ?? "");
		this.model.setProperty("/previousText", this.getPageText(previous));
		this.model.setProperty("/nextKey", next?.key ?? "");
		this.model.setProperty("/nextText", this.getPageText(next));
		this.model.setProperty("/issueUrl", this.getIssueUrl(key));

		document.title =
			index >= 0
				? `ui5.touch.controls — ${this.getPageText(allPages[index])}`
				: "ui5.touch.controls";
	}

	/**
	 * The address of a new issue, carrying the page it is reported from. A
	 * report that names its page is worth more than one that does not, and
	 * nobody types that in by hand.
	 */
	private getIssueUrl(key: string): string {
		if (!key) {
			return ISSUE_URL;
		}

		const parameters = new URLSearchParams({
			title: `[${key}] `,
			body: `<!-- ${this.getText("footerIssueBody")} -->\n\nPage: ${key}\nVersion: ${
				(this.model.getProperty("/version") as string) ?? ""
			}\nUI5: ${this.model.getProperty("/ui5Version") as string}\n\n`,
		});

		return `${ISSUE_URL}?${parameters.toString()}`;
	}

	/**
	 * Returns the name of a page in the current language. Only the
	 * introductory pages are translated - the others are named after their
	 * control.
	 */
	private getPageText(page: PageInfo | null): string {
		if (!page) {
			return "";
		}
		return page.textKey ? this.getText(page.textKey) : page.text;
	}

	public onMenuPress(): void {
		this.model.setProperty(
			"/sideExpanded",
			!(this.model.getProperty("/sideExpanded") as boolean),
		);
	}

	public onLogoPress(): void {
		this.getRouter().navTo(allPages[0].key);
	}

	public onNavigationSelect(event: SideNavigation$ItemSelectEvent): void {
		const key = event.getParameter("item")?.getProperty("key") as
			| string
			| undefined;
		if (key) {
			this.getRouter().navTo(key);
		}

		// where the window is too narrow for the navigation beside the
		// content, it lies over the content - and has done its job once a
		// page is picked
		if (!this.wide) {
			this.model.setProperty("/sideExpanded", false);
		}
	}

	/**
	 * Switches the language of the whole demo. UI5 reloads the resource bundle
	 * and re-renders everything, so nothing else has to be done here.
	 */
	public onLanguageChange(event: ComboBox$ChangeEvent): void {
		const language = event.getSource().getSelectedKey();
		if (language) {
			setLanguage(language);
		}
	}

	public onThemeChange(event: Select$ChangeEvent): void {
		const theme = event.getParameter("selectedItem")?.getKey();
		if (theme) {
			setTheme(theme);
		}
	}

	/**
	 * Opens the page on another release of UI5. There is no switching it while
	 * it runs, so this loads the page again.
	 */
	public onUi5Change(event: Select$ChangeEvent): void {
		const release = event.getParameter("selectedItem")?.getKey();
		if (release) {
			window.location.assign(getReleaseUrl(release));
		}
	}

	/**
	 * Fills the suggestion list of the search while the visitor types.
	 *
	 * Where nothing matches, one entry is offered that says so. It carries no
	 * key, and {@link onSearch} leaves an entry without a key alone, so it
	 * reads as a line rather than acting as one.
	 */
	public onSearchSuggest(event: SearchField$SuggestEvent): void {
		const query = event.getParameter("suggestValue") ?? "";
		const hits = findPages(this.searchIndex, query);
		const items =
			hits.length || !query.trim()
				? hits
				: [
						{
							key: "",
							text: this.getText("searchNoResults", [query]),
							description: "",
							icon: "",
						},
					];

		this.model.setProperty("/searchSuggestions", items);
		// Filling the aggregation is not enough: a sap.m.SearchField leaves it
		// to the application to say when the list is worth showing, because
		// only the application knows whether what it filled in is an answer
		// yet. The items are in by now - a JSON model updates its bindings on
		// the spot - so the list has something to show.
		event.getSource().suggest(items.length > 0);
	}

	/**
	 * Opens the page that was picked from the suggestions, or - where the
	 * visitor just pressed Enter - the best of what the query matches.
	 */
	public onSearch(event: SearchField$SearchEvent): void {
		const picked = event.getParameter("suggestionItem")?.getKey();
		const key =
			picked ?? findPages(this.searchIndex, event.getParameter("query") ?? "")[0]?.key;

		if (!key) {
			return;
		}

		this.getRouter().navTo(key);
		// the field has done its job; leaving the query in it would only be in
		// the way of the page it just opened
		event.getSource().setValue("");
		this.model.setProperty("/searchSuggestions", []);
	}

	public onPreviousPress(): void {
		this.navigate("/previousKey");
	}

	public onNextPress(): void {
		this.navigate("/nextKey");
	}

	/**
	 * Opens the repository. The mark in the header is an icon of the demo font
	 * rather than an image, which is what a button carries and a link does not
	 * - so the link is made here.
	 */
	public onGithubPress(): void {
		window.open(
			"https://github.com/mariokernich/ui5-touch-controls",
			"_blank",
			"noopener",
		);
	}

	private navigate(path: string): void {
		const key = this.model.getProperty(path) as string;
		if (key) {
			this.getRouter().navTo(key);
		}
	}
}
