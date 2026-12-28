import JSONModel from "sap/ui/model/json/JSONModel";
import { SizeMode } from "ui5/touch/controls/library";
import BaseController from "../BaseController";

/**
 * Controller of the Label page.
 *
 * @namespace ui5.touch.controls.demo.controller.sapm
 */
export default class Label extends BaseController {
	public onInit(): void {
		this.setControlIntro("Label");

		this.getView()?.setModel(
			new JSONModel(
				{
					text: this.getText("qdLabelQuantity"),
					size: SizeMode.L,
					required: true,
					showColon: false,
					wrapping: false,
				},
				true,
			),
			"json",
		);

		this.setExample(`
<mvc:View
	xmlns:mvc="sap.ui.core.mvc"
	xmlns:tc="ui5.touch.controls">
	<tc:Label
		text="Quantity"
		labelFor="quantity"
		required="true"
		size="XL" />
	<tc:Input
		id="quantity"
		value="{/quantity}"
		size="XL" />
</mvc:View>
`);
	}
}
