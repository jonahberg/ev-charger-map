import { cx } from "@/lib/cx";
import type { VehicleClass } from "@/lib/data/types";

/**
 * The square mark for a site's vehicle class, as on the figures: amber for
 * heavy-duty (larger at megawatt sites), blue for medium-duty, hollow when
 * planned, a small gray dot for any other fast charger.
 */
export function ClassMark({
  vehicleClass,
  planned = false,
  megawatt = false,
  className,
}: {
  vehicleClass: VehicleClass;
  planned?: boolean;
  megawatt?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cx(
        "inline-block shrink-0",
        vehicleClass === "HD"
          ? cx(megawatt ? "size-3.5" : "size-2.5", planned ? "border-[1.5px] border-hd" : "bg-hd")
          : vehicleClass === "MD"
            ? cx("size-[5px]", planned ? "border border-md" : "bg-md")
            : "size-[5px] rounded-full bg-dust",
        className,
      )}
    />
  );
}
