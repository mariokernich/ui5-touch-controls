import { SizeMode } from "ui5/touch/controls/library";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $LabelSettings } from "sap/m/Label";

declare module "./Label" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $LabelSettings_1 extends $LabelSettings {

        /**
         * Touch size of the label.
         */
        size?: SizeMode | PropertyBindingInfo | `{${string}}`;
    }

    export default interface Label {

        // property: size

        /**
         * Touch size of the label.
         */
        getSize(): SizeMode;

        /**
         * Touch size of the label.
         */
        setSize(size: SizeMode): this;
    }
}
