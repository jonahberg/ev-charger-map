import { ImageResponse } from "next/og";
import { OG_COLORS, OG_SIZE, OgFact, OgFrame, OgMark, ogFonts } from "@/components/seo/og";
import { getSummary } from "@/lib/data/queries";
import { formatNumber } from "@/lib/format";

export const alt =
  "ChargeFleet: how many US public fast-charging sites federal records say medium- and heavy-duty trucks can reach";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const summary = await getSummary();
  const open = summary.open;
  return new ImageResponse(
    <OgFrame topRight={`As of ${summary.date}`}>
      <div
        style={{
          display: "flex",
          marginTop: "auto",
          fontSize: 66,
          fontWeight: 500,
          letterSpacing: "-0.045em",
          lineHeight: 1.02,
          maxWidth: 1060,
        }}
      >
        {`The United States has ${formatNumber(open.total)} public fast-charging sites. Federal records say a heavy-duty truck can pull into ${formatNumber(open.HD)}.`}
      </div>
      <div style={{ display: "flex", marginTop: 44 }}>
        <OgFact label="Open, any vehicle" value={formatNumber(open.total)} />
        <OgFact
          label="Medium-duty or larger"
          value={formatNumber(open.MD + open.HD)}
          mark={<OgMark vehicleClass="MD" />}
        />
        <OgFact label="Heavy-duty" value={formatNumber(open.HD)} mark={<OgMark vehicleClass="HD" />} />
        <OgFact label="Class not reported" value={`${Math.round((open.none / open.total) * 100)}%`} />
      </div>
      <div style={{ display: "flex", marginTop: 20, fontSize: 22, color: OG_COLORS.ink3 }}>
        From the U.S. Department of Energy&apos;s Alternative Fuels Data Center station records.
      </div>
    </OgFrame>,
    { ...OG_SIZE, fonts: await ogFonts() },
  );
}
