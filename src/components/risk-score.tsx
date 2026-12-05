import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import type { InherentRiskResult, RiskBandKey } from "@/lib/domain/scoring";

const BAND_LABELS: Record<RiskBandKey, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

const BAND_RANGES: Record<RiskBandKey, string> = {
  low: "0–39",
  medium: "40–59",
  high: "60–79",
  critical: "80–100",
};

export function RiskScorePanel({
  result,
  title = "Inherent exposure",
  description = "Illustrative factor model — not an approval or certification",
}: {
  result: InherentRiskResult;
  title?: string;
  description?: string;
}) {
  const activeBand = result.band?.key;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="text-3xl font-semibold tabular-nums">
              {result.score === null ? "Not calculable" : result.score.toFixed(1)}
              {result.score !== null ? <span className="text-base font-normal text-muted-foreground"> / 100</span> : null}
            </div>
            <p className="text-xs text-muted-foreground">Weighted inherent exposure score</p>
          </div>
          {activeBand ? (
            <Badge variant={activeBand === "critical" ? "destructive" : activeBand === "high" ? "outline" : "secondary"}>
              {BAND_LABELS[activeBand]} · {BAND_RANGES[activeBand]}
            </Badge>
          ) : (
            <Badge variant="outline">No band</Badge>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Progress value={result.score ?? 0} aria-label="Inherent exposure score" />
          <div className="grid grid-cols-4 gap-1 text-center text-[11px]" aria-label="Risk band scale">
            {(Object.keys(BAND_LABELS) as RiskBandKey[]).map((key) => (
              <div
                key={key}
                className={`rounded-md border px-1 py-1 ${activeBand === key ? "border-foreground bg-muted font-semibold text-foreground" : "border-transparent text-muted-foreground"}`}
              >
                {BAND_LABELS[key]}
                <span className="block text-[10px]">{BAND_RANGES[key]}</span>
              </div>
            ))}
          </div>
        </div>

        <Table>
          <TableBody>
            {result.breakdown.map((item) => (
              <TableRow key={item.key}>
                <TableCell className="font-medium">{item.label}</TableCell>
                <TableCell className="text-right">{item.rating} / 5</TableCell>
                <TableCell className="text-right">{item.weight}%</TableCell>
                <TableCell className="whitespace-nowrap text-right text-xs tabular-nums">{item.contribution.toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {result.missing.length > 0 ? (
          <Alert variant="destructive">
            <AlertTitle>Score unavailable</AlertTitle>
            <AlertDescription>
              {result.missing.join(" ")} Missing or invalid inputs are never silently treated as zero.
            </AlertDescription>
          </Alert>
        ) : null}

        <p className="text-xs text-muted-foreground">
          Calculation version {result.calculationVersion}. Scores support human review; they never approve, reject or certify a supplier.
        </p>
      </CardContent>
    </Card>
  );
}
