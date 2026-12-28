import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $ButtonSettings } from "./Button";

declare module "./HoldButton" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $HoldButtonSettings extends $ButtonSettings {

        /**
         * How long the button has to be held until it fires
        <code>press</code>, in milliseconds.
         */
        holdTime?: number | PropertyBindingInfo | `{${string}}`;
    }

    export default interface HoldButton {

        // property: holdTime

        /**
         * How long the button has to be held until it fires
        <code>press</code>, in milliseconds.
         */
        getHoldTime(): number;

        /**
         * How long the button has to be held until it fires
        <code>press</code>, in milliseconds.
         */
        setHoldTime(holdTime: number): this;
    }
}
