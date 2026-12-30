import type Dialog from "sap/m/Dialog";
import MessageToast from "sap/m/MessageToast";
import type { Slider$LiveChangeEvent } from "sap/m/Slider";
import type Toolbar from "sap/m/Toolbar";
import type Event from "sap/ui/base/Event";
import JSONModel from "sap/ui/model/json/JSONModel";
import type SizedButton from "ui5/touch/controls/Button";
import { SizeMode } from "ui5/touch/controls/library";
import BaseController from "../BaseController";

/**
 * Controller of the OverflowToolbar page.
 *
 * @namespace ui5.touch.controls.demo.controller.sapm
 */
export default class OverflowToolbar extends BaseController {
	private model!: JSONModel;
	/**
	 * The dialog, as the promise of it: kept from the first press on, so a
	 * second press before it has loaded opens the same dialog instead of
	 * loading another one with the same ids.
	 */
	private dialog?: Promise<Dialog>;

	public onInit(): void {
		this.setControlIntro("OverflowToolbar");

		this.model = new JSONModel(
			{ size: SizeMode.L, containerWidth: "100%" },
			true,
		);
		this.getView()?.setModel(this.model, "json");

		this.setSnippets({
			main: [
				`
<mvc:View
	xmlns:mvc="sap.ui.core.mvc"
	xmlns="sap.m"
	xmlns:tc="ui5.touch.controls">
	<Page showFooter="true">
		<footer>
			<tc:OverflowToolbar size="XL">
				<tc:Button
					text="New"
					type="Emphasized"
					icon="sap-icon://add"
					size="XL"
					press=".onNew" />
				<tc:Button
					text="Edit"
					icon="sap-icon://edit"
					size="XL"
					press=".onEdit" />
				<ToolbarSpacer />
				<tc:Button
					text="Delete"
					type="Reject"
					icon="sap-icon://delete"
					size="XL"
					press=".onDelete">
					<tc:layoutData>
						<OverflowToolbarLayoutData priority="NeverOverflow" />
					</tc:layoutData>
				</tc:Button>
			</tc:OverflowToolbar>
		</footer>
	</Page>
</mvc:View>
`,
			],
			dialog: [
				`
<core:FragmentDefinition
	xmlns="sap.m"
	xmlns:core="sap.ui.core"
	xmlns:tc="ui5.touch.controls">
	<!-- buttons only takes sap.m.Button, footer takes any sap.m.Toolbar -->
	<Dialog title="Order 4711" contentWidth="420px">
		<Text text="Approve the order?" />
		<footer>
			<tc:OverflowToolbar size="XL">
				<tc:Button
					text="Save"
					type="Emphasized"
					icon="sap-icon://save"
					size="XL"
					press=".onSave" />
				<tc:Button
					text="Cancel"
					icon="sap-icon://decline"
					size="XL"
					press=".onCancel" />
				<ToolbarSpacer />
				<tc:Button
					text="Approve"
					type="Accept"
					icon="sap-icon://accept"
					size="XL"
					press=".onApprove" />
			</tc:OverflowToolbar>
		</footer>
	</Dialog>
</core:FragmentDefinition>
`,
			],
		});
	}

	/**
	 * Opens the dialog whose footer is a touch OverflowToolbar.
	 */
	public async onOpenDialog(): Promise<void> {
		// prefixed with the id of the view and a dependent of it, like the
		// view's own content
		this.dialog ??= this.loadDialog();

		(await this.dialog).open();
	}

	private async loadDialog(): Promise<Dialog> {
		const dialog = (await this.loadFragment({
			name: "ui5.touch.controls.demo.view.OverflowDialog",
		})) as Dialog;

		// from UI5 1.110 on; before that the toolbar stays below the content
		if (typeof (dialog as { setFooter?: unknown }).setFooter === "function") {
			const toolbar = dialog.getContent().at(-1) as Toolbar;
			dialog.removeContent(toolbar);
			dialog.setFooter(toolbar);
		} else {
			// or there would be a gap between the toolbar and the edge
			dialog.setContentHeight("auto");
		}

		return dialog;
	}

	public async onCloseDialog(): Promise<void> {
		(await this.dialog)?.close();
	}

	public onWidthChange(event: Slider$LiveChangeEvent): void {
		this.model.setProperty(
			"/containerWidth",
			`${event.getParameter("value")}%`,
		);
	}

	public onDemoPress(event: Event<object, SizedButton>): void {
		MessageToast.show(
			this.getText("msgButtonPressed", [event.getSource().getText()]),
		);
	}
}
