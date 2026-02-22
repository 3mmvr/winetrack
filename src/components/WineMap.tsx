import { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, GeoJSON, Circle } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { Bottle } from "../types";
import storage from "../lib/storage";
import L from "leaflet";

// Fix for default marker icons in Leaflet + React
const markerIcon = "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png";
const markerShadow = "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png";

let DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

export default function WineMap() {
  const [aggregatedData, setAggregatedData] = useState<{ production: any[], consumption: any[] } | null>(null);
  const [geoData, setGeoData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"production" | "consumption">("consumption");

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const handler = () => { setLoading(true); fetchData(); };
    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      window.addEventListener("winetrack:data-changed", handler);
    }
    return () => {
      if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
        window.removeEventListener("winetrack:data-changed", handler);
      }
    };
  }, []);

  const fetchData = async () => {
    try {
      const aggData = storage.getAggregatedMap();
      const geoData = await storage.fetchRegionsGeoJSON();
      setAggregatedData(aggData as any);
      setGeoData(geoData);
    } catch (err) {
      console.error("Failed to fetch map data", err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="h-screen flex items-center justify-center text-[#A1A19A] italic">Loading Map...</div>;

  return (
    <div className="h-[calc(100vh-80px)] w-full relative">
      <MapContainer 
        center={[51.1657, 10.4515]} 
        zoom={6} 
        className="h-full w-full"
        zoomControl={false}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        />

        {/* Production Regions (Polygons) */}
        {viewMode === "production" && geoData && geoData.type && (
          <GeoJSON 
            key={JSON.stringify(geoData).length}
            data={geoData} 
            style={(feature) => {
              const regionName = feature?.properties?.name;
              const prodData = aggregatedData?.production?.find((p: any) => p.region === regionName);
              return {
                fillColor: prodData ? "#5A5A40" : "#A1A19A",
                weight: 1,
                opacity: 1,
                color: "white",
                fillOpacity: prodData ? 0.4 : 0.1
              };
            }}
            onEachFeature={(feature, layer) => {
              const regionName = feature?.properties?.name;
              const prodData = aggregatedData?.production?.find((p: any) => p.region === regionName);
              if (prodData) {
                layer.bindPopup(`
                  <div class="p-2 space-y-2">
                    <p class="font-bold text-sm text-[#5A5A40]">${regionName}</p>
                    <p class="text-xs font-bold uppercase tracking-wider text-[#A1A19A]">Production Stats</p>
                    <div class="flex justify-between items-center">
                      <span class="text-xs">Bottles Logged:</span>
                      <span class="text-xs font-bold">${prodData.count}</span>
                    </div>
                    <div class="pt-2 border-t border-black/5">
                      <p class="text-[10px] font-bold uppercase text-[#A1A19A] mb-1">Brands from here:</p>
                      <p class="text-[10px] italic">${prodData.brands}</p>
                    </div>
                  </div>
                `);
              }
            }}
          />
        )}

        {/* Consumption Points (Markers & Intensity Circles) */}
        {viewMode === "consumption" && aggregatedData?.consumption?.map((point, idx) => {
          if (!point.lat || !point.lng) return null;
          return (
            <div key={idx}>
              <Circle 
                center={[point.lat, point.lng]}
                radius={Math.sqrt(point.count) * 10000}
                pathOptions={{
                  fillColor: "#8B4513",
                  fillOpacity: 0.3,
                  stroke: false
                }}
              />
              <Marker position={[point.lat, point.lng]}>
                <Popup>
                  <div className="p-2 space-y-2">
                    <p className="font-bold text-sm text-[#8B4513]">${point.city}</p>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#A1A19A]">Consumption Stats</p>
                    <div className="flex justify-between items-center">
                      <span className="text-xs">Total Drank:</span>
                      <span className="text-xs font-bold">${point.count}</span>
                    </div>
                    <div className="pt-2 border-t border-black/5">
                      <p className="text-[10px] font-bold uppercase text-[#A1A19A] mb-1">Top Brands here:</p>
                      <p className="text-[10px] italic">${point.brands}</p>
                    </div>
                    <div className="pt-1">
                      <p className="text-[10px] font-bold uppercase text-[#A1A19A] mb-1">Origins most enjoyed:</p>
                      <p className="text-[10px] italic">${point.origins}</p>
                    </div>
                  </div>
                </Popup>
              </Marker>
            </div>
          );
        })}
      </MapContainer>

      {/* Map Overlay UI */}
      <div className="absolute top-6 left-6 right-6 z-[1000] space-y-4 pointer-events-none">
        <div className="bg-white/90 backdrop-blur-md p-4 rounded-3xl shadow-xl border border-black/5 pointer-events-auto">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h2 className="text-lg font-serif italic text-[#5A5A40]">Wine Hotspots</h2>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#A1A19A]">
                {viewMode === "consumption" ? "Consumption Intensity Map" : "Regional Production Map"}
              </p>
            </div>
          </div>
          
          <div className="flex gap-2 p-1 bg-[#F5F5F0] rounded-2xl">
            <button 
              onClick={() => setViewMode("consumption")}
              className={`flex-1 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${
                viewMode === "consumption" ? "bg-white text-[#8B4513] shadow-sm" : "text-[#A1A19A]"
              }`}
            >
              Consumption
            </button>
            <button 
              onClick={() => setViewMode("production")}
              className={`flex-1 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all ${
                viewMode === "production" ? "bg-white text-[#5A5A40] shadow-sm" : "text-[#A1A19A]"
              }`}
            >
              Production
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
