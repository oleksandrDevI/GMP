/** Фрагмент ответа advanced-search/companies (упрощённо) */
export type CompaniesHouseAdvancedItem = {
  company_name?: string;
  company_number?: string;
  company_status?: string;
  date_of_creation?: string;
  company_type?: string;
  sic_codes?: string[];
  registered_office_address?: {
    address_line_1?: string;
    locality?: string;
    postal_code?: string;
    country?: string;
  };
};

export type CompaniesHouseAdvancedResponse = {
  items?: CompaniesHouseAdvancedItem[];
  hits?: number;
  items_per_page?: number;
  start_index?: number;
  kind?: string;
};
