import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  APIProvider,
  Map,
  AdvancedMarker,
  InfoWindow,
  Pin,
  useAdvancedMarkerRef
} from '@vis.gl/react-google-maps';
import { blink, ServiceProvider } from '@/lib/blink';
import { Card } from '@/components/ui/card';

const MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_ID || 'e73373f509e108bafb15b1db'; // You can create a Map ID in Google Cloud Console for advanced markers

export function ProviderMap() {
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<ServiceProvider | null>(null);
  const [hoveredProviderId, setHoveredProviderId] = useState<string | null>(null);
  const navigate = useNavigate();
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  useEffect(() => {
    async function loadProviders() {
      try {
        const data = await blink.db.serviceProviders.list<ServiceProvider>({
          where: { isActive: "1" }
        });
        // Filter those with coordinates
        const withCoords = data.filter(p => p.latitude && p.longitude);
        setProviders(withCoords);
      } catch (error) {
        console.error('Failed to load providers for map:', error);
      }
    }
    loadProviders();
  }, []);

  if (!apiKey) {
    return (
      <div className="w-full h-[400px] bg-muted flex items-center justify-center rounded-xl border border-dashed">
        <p className="text-muted-foreground">Google Maps API Key not configured</p>
      </div>
    );
  }

  return (
    <section className="py-12 px-4 bg-background">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold mb-4">Service Providers Near You</h2>
          <p className="text-muted-foreground">Find trusted professionals in your local area</p>
        </div>
        
        <Card className="overflow-hidden border-2 border-primary/10 shadow-xl rounded-2xl h-[500px]">
          <APIProvider apiKey={apiKey}>
            <Map
              defaultCenter={{ lat: 51.5074, lng: -0.1278 }} // London
              defaultZoom={10}
              mapId={MAP_ID}
              gestureHandling={'greedy'}
              disableDefaultUI={false}
              className="w-full h-full"
            >
              {providers.map((provider) => (
                <ProviderMarker
                  key={provider.id}
                  provider={provider}
                  isHovered={hoveredProviderId === provider.id}
                  onMouseEnter={() => setHoveredProviderId(provider.id)}
                  onMouseLeave={() => setHoveredProviderId(null)}
                  onClick={() => navigate(`/provider/${provider.id}`)}
                />
              ))}
            </Map>
          </APIProvider>
        </Card>
      </div>
    </section>
  );
}

function ProviderMarker({ 
  provider, 
  isHovered, 
  onMouseEnter, 
  onMouseLeave, 
  onClick 
}: { 
  provider: ServiceProvider;
  isHovered: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onClick: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: Number(provider.latitude), lng: Number(provider.longitude) }}
        title={provider.businessName}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        onClick={onClick}
      >
        <Pin background={'#ec4699'} glyphColor={'#FFF'} borderColor={'#db2777'} />
      </AdvancedMarker>

      {isHovered && (
        <InfoWindow
          anchor={marker}
          maxWidth={250}
          onCloseClick={onMouseLeave}
          disableAutoPan={true}
        >
          <div 
            className="p-3 cursor-pointer hover:bg-muted transition-colors rounded flex flex-col items-center text-center"
            style={{ width: '220px', minHeight: '120px' }}
            onClick={onClick}
          >
            {provider.profileImage && (
              <img 
                src={provider.profileImage} 
                alt={provider.businessName} 
                className="w-16 h-16 rounded-full object-cover mb-3 border-2 border-primary shadow-sm"
              />
            )}
            <p className="font-bold text-purple-deep mb-2">{provider.businessName}</p>
            
            {provider.keywords && (
              <div className="flex flex-wrap gap-1 justify-center mt-1">
                {provider.keywords.split(',').map((kw, i) => (
                  <span 
                    key={i} 
                    className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full border border-primary/20"
                  >
                    {kw.trim()}
                  </span>
                ))}
              </div>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}
