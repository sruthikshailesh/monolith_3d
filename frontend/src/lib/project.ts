import projectData from "@/data/project.json";

export type NavItem = {
  label: string;
  href: string;
};

export type Apartment = {
  id: string;
  type: string;
  area: number;
  bedrooms: number;
  bathrooms: number;
  balconies: number;
  available: boolean;
};

export type Floor = {
  level: number;
  label: string;
  apartments: Apartment[];
};

export type Project = {
  name: string;
  tagline: string;
  location: string;
  navigation: NavItem[];
  floors: Floor[];
};

const project: Project = projectData;

export default project;

export function getFloorByLevel(level: number): Floor | undefined {
  return project.floors.find((floor) => floor.level === level);
}
