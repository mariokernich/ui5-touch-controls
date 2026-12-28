import JSONModel from "sap/ui/model/json/JSONModel";
import type { ScanListener$ScanEvent } from "ui5/touch/controls/ScanListener";
import BaseController from "../BaseController";

/** one row of the event table */
interface LogEntry {
	value: string;
	time: string;
}

/** how many scans are kept in the table */
const LOG_LENGTH = 12;

/** the code the button sends */
const SAMPLE_CODE = "4006381333931";

/**
 * Controller of the ScanListener page.
 *
 * @namespace ui5.touch.controls.demo.controller.new
 */
export default class ScanListener extends BaseController {
	private model!: JSONModel;

	public onInit(): void {
		this.setControlIntro("ScanListener");
		this.setApi("ScanListener");

		this.model = new JSONModel(
			{
				enabled: true,
				scanTimeout: 50,
				minLength: 3,
				log: [] as LogEntry[],
			},
			true,
		);
		this.getView()?.setModel(this.model, "json");

		this.setSnippets({
			main: [
				{
					code: `
<mvc:View
	xmlns:mvc="sap.ui.core.mvc"
	xmlns="sap.m"
	xmlns:tc="ui5.touch.controls">
	<Page title="Goods receipt">
		<dependents>
			<tc:ScanListener
				prefix="]C1"
				scan=".onScan" />
		</dependents>
	</Page>
</mvc:View>
`,
				},
				{
					language: "typescript",
					code: `
onScan(event: ScanListener$ScanEvent): void {
	// whatever has the focus - a field, a button, nothing at all
	this.getRouter().navTo("article", {
		code: event.getParameter("value"),
	});
}
`,
				},
			],
		});
	}

	public onScan(event: ScanListener$ScanEvent): void {
		const entries = this.model.getProperty("/log") as LogEntry[];

		entries.unshift({
			value: event.getParameter("value") ?? "",
			time: new Date().toLocaleTimeString(),
		});
		this.model.setProperty("/log", entries.slice(0, LOG_LENGTH));
	}

	/** Sends the keys a scanner sends, for a visitor who has none. */
	public onSimulate(): void {
		for (const key of [...SAMPLE_CODE, "Enter"]) {
			(document.activeElement ?? document.body).dispatchEvent(
				new KeyboardEvent("keydown", { key: key, bubbles: true, cancelable: true }),
			);
		}
	}
}
