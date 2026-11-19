export type HomeFixtureVariant='populated'|'after_buy'|'after_sell'|'new_account';
export interface HomeSummary {
  tier:string|null;
  experience:string|null;
  volume:string|null;
  growth:string|null;
  level:string|null;
}
export interface HomeOverview {
  userId:string;
  dataMode:'account';
  state:'empty'|'ready'|'unavailable';
  summary:HomeSummary;
  updatedAt:string;
}
