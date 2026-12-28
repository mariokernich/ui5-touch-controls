import type Control from "sap/ui/core/Control";
import JSONModel from "sap/ui/model/json/JSONModel";
import Size from "ui5/touch/controls/DefaultSize";
import { SizeMode } from "ui5/touch/controls/library";
import BaseController from "../BaseController";

/**
 * Controller of the DefaultSize page.
 *
 * It sets the size of two containers and not the one of the application: that
 * one would reach the other pages of the demo as well.
 *
 * @namespace ui5.touch.controls.demo.controller.classes
 */
export default class DefaultSize extends BaseController {
	private model!: JSONModel;

	public onInit(): void {
		this.setControlIntro("DefaultSize");

		this.model = new JSONModel({ outer: SizeMode.L, inner: "" }, true);
		this.getView()?.setModel(this.model, "json");
		this.applySizes();

		this.setSnippets({
			main: [
				{
					language: "typescript",
					code: `
import DefaultSize from "ui5/touch/controls/DefaultSize";
import { SizeMode } from "ui5/touch/controls/library";

// for the whole application, in the init of the component
DefaultSize.set(SizeMode.XL);

// for a container and everything in it
DefaultSize.set(SizeMode["3XL"], this.byId("footer"));

// and back to what is around it
DefaultSize.set(null, this.byId("footer"));
`,
				},
				{
					code: `
<mvc:View
	xmlns:mvc="sap.ui.core.mvc"
	xmlns="sap.m"
	xmlns:app="http://schemas.sap.com/sapui5/extension/sap.ui.core.CustomData/1"
	xmlns:tc="ui5.touch.controls">
	<Page app:touchSize="XL">
		<tc:Label text="Quantity" labelFor="quantity" />
		<tc:StepInput id="quantity" value="{/quantity}" />
		<!-- a size of its own wins -->
		<tc:Button text="Save" size="3XL" press=".onSave" />
	</Page>
</mvc:View>
`,
				},
			],
		});
	}

	public onSizeChange(): void {
		this.applySizes();
	}

	private applySizes(): void {
		for (const id of ["outer", "inner"]) {
			Size.set(
				(this.model.getProperty(`/${id}`) as SizeMode | "") || null,
				this.byId(id) as Control,
			);
		}
	}
}
