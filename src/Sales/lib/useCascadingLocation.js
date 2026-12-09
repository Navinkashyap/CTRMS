import { useEffect, useMemo, useRef, useState } from "react";
import { getLocationZips } from "./salesApi";
import {
  findCountry,
  getDefaultZip,
  getLocationCountryIso,
  getLocationStateIso,
  getMasterCountryNames,
  getZipsForCity,
} from "../../lib/locationData";

const sameText = (a, b) => (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();

const withCurrent = (options, current) =>
  current && !options.some((o) => sameText(o, current)) ? [current, ...options] : options;

const uniqueActiveNames = (items = []) => {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    if (!item || String(item.status || "Active").trim().toLowerCase() === "inactive") continue;
    const name = String(item.name || "").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }
  return result.sort((a, b) => a.localeCompare(b));
};

const uniqueZips = (list) =>
  [...new Set((list || []).map((z) => String(z || "").trim()).filter(Boolean))];

const clientZipCache = new Map();
const EMPTY_LIST = [];

/**
 * Country, State, City dropdown lists from Admin masters + cached postal lookup
 * for ClientForm and ContactForm.
 */
export const useCascadingLocation = ({
  form,
  setForm,
  masters = {},
  syncCurrency = false,
}) => {
  const [remoteZips, setRemoteZips] = useState([]);
  const [loadingZips, setLoadingZips] = useState(false);
  const autoFillZipRef = useRef(false);

  const masterCountries = masters.countries || EMPTY_LIST;
  const masterStates = masters.states || EMPTY_LIST;
  const masterCities = masters.cities || EMPTY_LIST;

  const countryOptions = useMemo(
    () => withCurrent(getMasterCountryNames(masterCountries), form.country),
    [masterCountries, form.country]
  );

  const availableStates = useMemo(
    () => withCurrent(uniqueActiveNames(masterStates), form.state),
    [masterStates, form.state]
  );

  const availableCities = useMemo(
    () => withCurrent(uniqueActiveNames(masterCities), form.city),
    [masterCities, form.city]
  );

  const staticZips = useMemo(
    () => getZipsForCity(form.city, form.country, form.state),
    [form.city, form.country, form.state]
  );

  useEffect(() => {
    const country = (form.country || "").trim();
    const state = (form.state || "").trim();
    const city = (form.city || "").trim();

    if (!country || !city) {
      setRemoteZips([]);
      setLoadingZips(false);
      return;
    }

    const cacheKey = `${country.toLowerCase()}|${state.toLowerCase()}|${city.toLowerCase()}`;
    if (clientZipCache.has(cacheKey)) {
      const cached = clientZipCache.get(cacheKey);
      setRemoteZips(cached);
      setLoadingZips(false);
      if (autoFillZipRef.current && cached.length > 0) {
        autoFillZipRef.current = false;
        setForm((prev) => (prev.zip ? prev : { ...prev, zip: cached[0] }));
      }
      return;
    }

    let cancelled = false;
    setLoadingZips(true);
    getLocationZips({
      country,
      state,
      city,
      countryCode: getLocationCountryIso(country),
      stateCode: getLocationStateIso(country, state),
    })
      .then((zips) => {
        if (cancelled) return;
        const cleaned = uniqueZips(zips);
        if (cleaned.length > 0) {
          clientZipCache.set(cacheKey, cleaned);
        }
        setRemoteZips(cleaned);
        if (autoFillZipRef.current && cleaned.length > 0) {
          autoFillZipRef.current = false;
          setForm((prev) => (prev.zip ? prev : { ...prev, zip: cleaned[0] }));
        }
      })
      .catch(() => {
        if (!cancelled) setRemoteZips([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingZips(false);
      });

    return () => {
      cancelled = true;
    };
  }, [form.country, form.state, form.city, setForm]);

  const availableZips = useMemo(
    () => uniqueZips([...staticZips, ...remoteZips]),
    [staticZips, remoteZips]
  );

  const handleCountryChange = (e) => {
    const newCountry = e.target.value;
    const newCurrency = findCountry(newCountry)?.currency || "USD";

    setForm((prev) => ({
      ...prev,
      country: newCountry,
      ...(syncCurrency
        ? { currency: sameText(newCountry, "India") ? "INR" : prev.currency || newCurrency }
        : {}),
    }));
  };

  const handleStateChange = (e) => {
    const newState = e.target.value;

    setForm((prev) => ({
      ...prev,
      state: newState,
    }));
  };

  const handleCityChange = (e) => {
    const newCity = e.target.value;
    const firstZip = getDefaultZip(newCity, form.country, form.state);
    autoFillZipRef.current = !firstZip;

    setForm((prev) => ({
      ...prev,
      city: newCity,
      zip: firstZip,
    }));
  };

  const handleZipChange = (val) => {
    autoFillZipRef.current = false;
    setForm((prev) => ({ ...prev, zip: val }));
  };

  return {
    countryOptions,
    availableStates,
    availableCities,
    availableZips,
    loadingZips,
    handleCountryChange,
    handleStateChange,
    handleCityChange,
    handleZipChange,
  };
};
