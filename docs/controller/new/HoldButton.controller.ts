import MessageToast from "sap/m/MessageToast";
import JSONModel from "sap/ui/model/json/JSONModel";
import { SizeMode } from "ui5/touch/controls/library";
import BaseController from "../BaseController";

/**
 * Controller of the HoldButton page.
 *
 * @namespace ui5.touch.controls.demo.controller.new
 */
export default class HoldButton extends BaseController {
	public onInit(): void {
		this.setControlIntro("HoldButton");
		this.setApi("HoldButton");

		this.getView()?.setModel(
			new JSONModel(
				{
					size: SizeMode.XL,
					holdTime: 1000,
					type: "Reject",
					enabled: true,
				},
				true,
			),
			"json",
		);

		this.setExample(`
<mvc:View
	xmlns:mvc="sap.ui.core.mvc"
	xmlns:tc="ui5.touch.controls">
	<tc:HoldButton
		text="Stop the machine"
		icon="sap-icon://stop"
		type="Reject"
		size="3XL"
		holdTime="1500"
		press=".onStop" />
</mvc:View>
`);
	}

	public onPress(): void {
		MessageToast.show(this.getText("msgHeld"));
	}
}
