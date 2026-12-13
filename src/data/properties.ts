export type StayType = "Boys" | "Girls" | "Co-living";

export interface Property {
  id: string;
  name: string;
  locality: string;
  distance: string;
  type: StayType;
  price: number;
  availability: string;
  availabilityTone: "open" | "limited";
  verified: boolean;
  image: string;
}

export const PROPERTIES: Property[] = [
  {
    id: "fernwood-residency",
    name: "Fernwood Residency",
    locality: "Gachibowli",
    distance: "1.2 km from campus",
    type: "Co-living",
    price: 9200,
    availability: "Available now",
    availabilityTone: "open",
    verified: true,
    image: "/images/property-1.jpg",
  },
  {
    id: "cypress-house",
    name: "Cypress House",
    locality: "Kondapur",
    distance: "2.4 km from campus",
    type: "Boys",
    price: 7400,
    availability: "3 rooms left",
    availabilityTone: "limited",
    verified: true,
    image: "/images/property-2.jpg",
  },
  {
    id: "sattva-stay",
    name: "Sattva Stay",
    locality: "Madhapur",
    distance: "0.9 km from campus",
    type: "Girls",
    price: 8600,
    availability: "Limited availability",
    availabilityTone: "limited",
    verified: false,
    image: "/images/property-3.jpg",
  },
];
