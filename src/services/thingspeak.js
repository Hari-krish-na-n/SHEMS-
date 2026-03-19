export async function fetchThingSpeakData(config) {
  const { channelId, readApiKey, solarField, gridField, batteryField } = config;
  
  if (!channelId) return [];

  const url = `https://api.thingspeak.com/channels/${channelId}/feeds.json?api_key=${readApiKey}&results=50`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('Failed to fetch data from ThingSpeak');
    }

    const data = await response.json();
    
    let simulatedSoc = 50; // Starting point for simulation if not provided
    
    return data.feeds.map(feed => {
      const solar = parseFloat(String(feed[solarField] || '0'));
      const transformer = parseFloat(String(feed[gridField] || '0'));
      const consumed = parseFloat(String(feed[batteryField] || '0'));
      
      // User Logic:
      // If Solar >= Consumed: System runs fully on solar, Excess stored in battery
      // If Solar < Consumed: Remaining from transformer
      
      const excess = Math.max(0, solar - consumed);
      const transformerNeeded = Math.max(0, consumed - solar);
      
      // Update simulated SOC (rough estimation for visualization)
      // Assuming 1000W for 1 hour is 10% SOC change for a 10kWh battery
      // Here we have 5 min intervals (ThingSpeak default is often slower, but let's assume 1 min for calculation)
      const socChange = (excess > 0 ? excess : -transformerNeeded) / 1000; 
      simulatedSoc = Math.min(100, Math.max(0, simulatedSoc + socChange));

      return {
        timestamp: new Date(feed.created_at),
        solar: isNaN(solar) ? 0 : solar,
        transformer: isNaN(transformer) ? 0 : transformer,
        consumed: isNaN(consumed) ? 0 : consumed,
        batteryFlow: excess > 0 ? excess : (solar < consumed ? (solar - consumed) : 0),
        batterySoc: simulatedSoc,
        savings: Math.max(0, consumed - transformer) // Energy from solar = Consumed - Transformer usage
      };
    });
  } catch (error) {
    console.error('ThingSpeak Fetch Error:', error);
    return [];
  }
}

// Mock data generator for demo purposes
export function generateMockData() {
  const data = [];
  const now = new Date();
  
  let batterySoc = 65; // Starting SOC
  
  for (let i = 49; i >= 0; i--) {
    const timestamp = new Date(now.getTime() - i * 5 * 60 * 1000);
    
    // Time of day factor (0-24)
    const hour = (now.getHours() - (i * 5 / 60) + 24) % 24;
    
    // Solar: peak at noon, 0 at night
    const solarBase = Math.max(0, Math.sin((hour - 6) * Math.PI / 12) * 800);
    const solar = solarBase + (Math.random() - 0.5) * 50;
    
    // Consumed: base load + peaks in morning/evening
    const consumedBase = 300 + (hour > 7 && hour < 9 ? 400 : 0) + (hour > 18 && hour < 21 ? 600 : 0);
    const consumed = consumedBase + (Math.random() - 0.5) * 100;
    
    // Logic:
    let transformer = 0;
    let excess = 0;
    
    if (solar >= consumed) {
      excess = solar - consumed;
      transformer = 0;
    } else {
      transformer = consumed - solar;
      excess = 0;
    }
    
    // Battery SOC simulation
    const chargeEffect = (excess > 0 ? excess : -transformer) / 200;
    batterySoc = Math.min(100, Math.max(10, batterySoc + chargeEffect));
    
    data.push({
      timestamp,
      solar: Math.max(0, solar),
      transformer: Math.max(0, transformer),
      consumed: Math.max(0, consumed),
      batteryFlow: excess > 0 ? excess : (solar < consumed ? (solar - consumed) : 0),
      batterySoc,
      savings: Math.max(0, consumed - transformer)
    });
  }
  
  return data;
}
