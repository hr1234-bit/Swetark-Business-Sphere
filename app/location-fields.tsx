import { useEffect, useState } from "react";
import countries from "./countries.json";
import type { Row } from "./model";

const countryCodes = new Map(
  Object.entries(countries).map(([code, name]) => [name as string, code]),
);
type Regions = Record<string, string[]>;
type Props = { values: Row; change: (fields: Row) => void };
const manualOption = "__manual__";

export function LocationFields({ values, change }: Props) {
  const country = values.Country || "";
  const code = countryCodes.get(country);
  return (
    <>
      <label>
        Country *
        <select
          name="Country"
          required
          value={country}
          onChange={(e) =>
            change({ Country: e.target.value, State: "", City: "" })
          }
        >
          <option value="">Select country</option>
          {country && !code && <option>{country}</option>}
          {Array.from(countryCodes.keys(), (name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <RegionFields key={country} code={code} values={values} change={change} />
    </>
  );
}

function RegionFields({ code, values, change }: Props & { code?: string }) {
  const [regions, setRegions] = useState<Regions>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const state = values.State || "";
  useEffect(() => {
    if (!code) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/locations/" + code + ".json", {
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!controller.signal.aborted) setRegions(data);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    load();
    return () => controller.abort();
  }, [code, attempt]);
  const states = Object.keys(regions ?? {});
  // Preserve saved free-text locations from profiles created before the dropdowns.
  if (state && !states.includes(state)) states.unshift(state);
  const cities = regions && Object.hasOwn(regions, state) ? regions[state] : [];
  const ready = !!regions || (!code && !!state);
  return (
    <>
      <div>
        <label>
          State *
          <select
            name="State"
            required
            disabled={!ready}
            value={state}
            onChange={(e) => change({ State: e.target.value, City: "" })}
          >
            <option value="">
              {!code
                ? "Select country first"
                : failed
                  ? "States unavailable"
                  : !regions
                    ? "Loading states…"
                    : "Select state or region"}
            </option>
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {failed && (
          <button
            type="button"
            className="retryLocation"
            onClick={() => {
              setFailed(false);
              retry((n) => n + 1);
            }}
          >
            Retry loading states
          </button>
        )}
      </div>
      <CityField
        key={state}
        cities={cities}
        enabled={ready && !!state}
        values={values}
        change={change}
      />
    </>
  );
}

function CityField({
  cities,
  enabled,
  values,
  change,
}: Props & { cities: string[]; enabled: boolean }) {
  const city = values.City || "";
  const [typing, setTyping] = useState(false);
  const manual = typing || (enabled && !!city && !cities.includes(city));
  return (
    <div>
      <label>
        City *
        <select
          name="City"
          required
          disabled={!enabled}
          value={manual ? manualOption : city}
          onChange={(e) => {
            const custom = e.target.value === manualOption;
            setTyping(custom);
            change({ City: custom ? "" : e.target.value });
          }}
        >
          <option value="">
            {enabled ? "Select city" : "Select state first"}
          </option>
          {enabled && (
            <option value={manualOption}>Other — enter city manually</option>
          )}
          {cities.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      {manual && (
        <label className="manualCity">
          Enter city name *
          <input
            name="CustomCity"
            required
            maxLength={200}
            pattern=".*\S.*"
            title="Enter a city name"
            value={city}
            onChange={(e) => change({ City: e.target.value })}
          />
        </label>
      )}
    </div>
  );
}
