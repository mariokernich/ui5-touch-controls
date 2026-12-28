import MessageToast from "sap/m/MessageToast";
import JSONModel from "sap/ui/model/json/JSONModel";
import type Control from "ui5/touch/controls/PinInput";
import type { PinInput$CompleteEvent } from "ui5/touch/controls/PinInput";
import { SizeMode } from "ui5/touch/controls/library";
import BaseController from "../BaseController";

/** the digits every PIN of this page starts with, up to its length */
const DIGITS = "12345678";

/**
 * Controller of the PinInput page.
 *
 * @namespace ui5.touch.controls.demo.controller.new
 */
export default class PinInput extends BaseController {
	private model!: JSONModel;

	public onInit(): void {
		this.setControlIntro("PinInput");
		this.setApi("PinInput");

		this.model = new JSONModel(
			{
				length: 4,
				masked: true,
				size: SizeMode.XL,
				enabled: true,
				editable: true,
				valueState: "None",
				valueStateText: "",
				showKeyboard: true,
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
	xmlns:tc="ui5.touch.controls">
	<tc:Label text="PIN" labelFor="pin" size="3XL" />
	<tc:PinInput
		id="pin"
		length="4"
		size="3XL"
		showKeyboard="true"
		complete=".onSignIn">
		<tc:keyboard>
			<tc:NumberPad size="3XL" />
		</tc:keyboard>
	</tc:PinInput>
</mvc:View>
`,
				},
				{
					language: "typescript",
					code: `
async onSignIn(event: PinInput$CompleteEvent): Promise<void> {
	const pinInput = event.getSource();

	// the server decides, and it is also what limits the number of tries
	if (await this.signIn(event.getParameter("value"))) {
		this.getRouter().navTo("home");
	} else {
		pinInput.setValue("");
		pinInput.setValueStateText("Wrong PIN, please try again");
		pinInput.setValueState(ValueState.Error);
	}
}
`,
				},
			],
		});
	}

	/**
	 * Stands in for the server of a real application: the right PIN of this
	 * page is 1234, as far as the field is long.
	 */
	public onComplete(event: PinInput$CompleteEvent): void {
		const value = event.getParameter("value") ?? "";

		event.getSource<Control>().setValue("");
		if (value === DIGITS.slice(0, value.length)) {
			this.showState("Success", "pinRight");
			MessageToast.show(this.getText("pinRight"));
		} else {
			this.showState("Error", "pinWrong");
		}
	}

	/** what was said about the last try is gone with the next one */
	public onLiveChange(): void {
		this.showState("None");
	}

	private showState(state: string, textKey?: string): void {
		this.model.setProperty("/valueState", state);
		this.model.setProperty("/valueStateText", textKey ? this.getText(textKey) : "");
	}
}
