
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "booking_intents": {
                  Row: {
                    "action": Database["public"]['Enums']["intent_action"],"amount_inr": number,"booking_id": string | null,"created_at": string,"expires_at": string,"hold_id": string | null,"id": string,"kind": Database["public"]['Enums']["booking_kind"],"summary": NonNullable<Json>,"token_hash": string,"used_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": Database["public"]['Enums']["intent_action"],"amount_inr": number,"booking_id"?: string | null,"created_at"?: string,"expires_at": string,"hold_id"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["booking_kind"],"summary": NonNullable<Json>,"token_hash": string,"used_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "action"?: Database["public"]['Enums']["intent_action"],"amount_inr"?: number,"booking_id"?: string | null,"created_at"?: string,"expires_at"?: string,"hold_id"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["booking_kind"],"summary"?: NonNullable<Json>,"token_hash"?: string,"used_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_intents_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_intents_hold_id_fkey"
      columns: ["hold_id"]
isOneToOne: false
      referencedRelation: "seat_holds"
      referencedColumns: ["id"]
    }
                  ]
                },"booking_seats": {
                  Row: {
                    "booking_id": string,"passenger_age": number | null,"passenger_gender": string | null,"passenger_name": string | null,"price_inr": number,"seat_no": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id": string,"passenger_age"?: number | null,"passenger_gender"?: string | null,"passenger_name"?: string | null,"price_inr": number,"seat_no": string
                  }
                  Update: {
                    "booking_id"?: string,"passenger_age"?: number | null,"passenger_gender"?: string | null,"passenger_name"?: string | null,"price_inr"?: number,"seat_no"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_seats_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    }
                  ]
                },"bookings": {
                  Row: {
                    "cancelled_at": string | null,"code": string,"created_at": string,"ends_at": string,"id": string,"kind": Database["public"]['Enums']["booking_kind"],"refund_inr": number | null,"show_id": string | null,"starts_at": string,"status": Database["public"]['Enums']["booking_status"],"summary": NonNullable<Json>,"total_inr": number,"trip_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"code": string,"created_at"?: string,"ends_at": string,"id"?: string,"kind": Database["public"]['Enums']["booking_kind"],"refund_inr"?: number | null,"show_id"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["booking_status"],"summary": NonNullable<Json>,"total_inr": number,"trip_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "cancelled_at"?: string | null,"code"?: string,"created_at"?: string,"ends_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["booking_kind"],"refund_inr"?: number | null,"show_id"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["booking_status"],"summary"?: NonNullable<Json>,"total_inr"?: number,"trip_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_show_id_fkey"
      columns: ["show_id"]
isOneToOne: false
      referencedRelation: "shows"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "bus_trips"
      referencedColumns: ["id"]
    }
                  ]
                },"bus_operators": {
                  Row: {
                    "id": string,"name": string,"rating": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"name": string,"rating": number
                  }
                  Update: {
                    "id"?: string,"name"?: string,"rating"?: number
                  }
                  Relationships: [
                    
                  ]
                },"bus_routes": {
                  Row: {
                    "distance_km": number,"duration_min": number,"from_city_id": string,"id": string,"is_popular": boolean,"to_city_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "distance_km": number,"duration_min": number,"from_city_id": string,"id": string,"is_popular"?: boolean,"to_city_id": string
                  }
                  Update: {
                    "distance_km"?: number,"duration_min"?: number,"from_city_id"?: string,"id"?: string,"is_popular"?: boolean,"to_city_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bus_routes_from_city_id_fkey"
      columns: ["from_city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bus_routes_to_city_id_fkey"
      columns: ["to_city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    }
                  ]
                },"bus_stops": {
                  Row: {
                    "city_id": string,"id": string,"landmark": string,"name": string,"offset_min": number
                  }
                  ComputedFields: never
                  Insert: {
                    "city_id": string,"id": string,"landmark": string,"name": string,"offset_min": number
                  }
                  Update: {
                    "city_id"?: string,"id"?: string,"landmark"?: string,"name"?: string,"offset_min"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "bus_stops_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    }
                  ]
                },"bus_trips": {
                  Row: {
                    "amenities": (string)[],"arrives_at": string,"base_fare_inr": number,"bus_type": string,"departs_at": string,"id": string,"is_ac": boolean,"is_sleeper": boolean,"layout_id": string,"operator_id": string,"route_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amenities"?: (string)[],"arrives_at": string,"base_fare_inr": number,"bus_type": string,"departs_at": string,"id": string,"is_ac": boolean,"is_sleeper": boolean,"layout_id": string,"operator_id": string,"route_id": string
                  }
                  Update: {
                    "amenities"?: (string)[],"arrives_at"?: string,"base_fare_inr"?: number,"bus_type"?: string,"departs_at"?: string,"id"?: string,"is_ac"?: boolean,"is_sleeper"?: boolean,"layout_id"?: string,"operator_id"?: string,"route_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bus_trips_layout_id_fkey"
      columns: ["layout_id"]
isOneToOne: false
      referencedRelation: "seat_layouts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bus_trips_operator_id_fkey"
      columns: ["operator_id"]
isOneToOne: false
      referencedRelation: "bus_operators"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bus_trips_route_id_fkey"
      columns: ["route_id"]
isOneToOne: false
      referencedRelation: "bus_routes"
      referencedColumns: ["id"]
    }
                  ]
                },"cities": {
                  Row: {
                    "aliases": (string)[],"id": string,"lat": number,"lng": number,"name": string,"name_ta": string,"state": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aliases"?: (string)[],"id": string,"lat": number,"lng": number,"name": string,"name_ta": string,"state": string
                  }
                  Update: {
                    "aliases"?: (string)[],"id"?: string,"lat"?: number,"lng"?: number,"name"?: string,"name_ta"?: string,"state"?: string
                  }
                  Relationships: [
                    
                  ]
                },"layout_seats": {
                  Row: {
                    "category": string,"col_no": number,"deck": string,"layout_id": string,"price_factor": number,"row_no": number,"seat_no": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"col_no": number,"deck": string,"layout_id": string,"price_factor": number,"row_no": number,"seat_no": string
                  }
                  Update: {
                    "category"?: string,"col_no"?: number,"deck"?: string,"layout_id"?: string,"price_factor"?: number,"row_no"?: number,"seat_no"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "layout_seats_layout_id_fkey"
      columns: ["layout_id"]
isOneToOne: false
      referencedRelation: "seat_layouts"
      referencedColumns: ["id"]
    }
                  ]
                },"movies": {
                  Row: {
                    "certificate": string,"genres": (string)[],"id": string,"language": string,"poster_path": string,"runtime_min": number,"sort_order": number,"synopsis": string,"title": string,"title_ta": string
                  }
                  ComputedFields: never
                  Insert: {
                    "certificate": string,"genres": (string)[],"id": string,"language": string,"poster_path": string,"runtime_min": number,"sort_order"?: number,"synopsis": string,"title": string,"title_ta": string
                  }
                  Update: {
                    "certificate"?: string,"genres"?: (string)[],"id"?: string,"language"?: string,"poster_path"?: string,"runtime_min"?: number,"sort_order"?: number,"synopsis"?: string,"title"?: string,"title_ta"?: string
                  }
                  Relationships: [
                    
                  ]
                },"places": {
                  Row: {
                    "aliases": (string)[],"city_id": string,"id": string,"lat": number,"lng": number,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aliases"?: (string)[],"city_id": string,"id": string,"lat": number,"lng": number,"name": string
                  }
                  Update: {
                    "aliases"?: (string)[],"city_id"?: string,"id"?: string,"lat"?: number,"lng"?: number,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "places_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    }
                  ]
                },"seat_claims": {
                  Row: {
                    "booking_id": string | null,"hold_id": string | null,"id": number,"seat_no": string,"show_id": string | null,"state": Database["public"]['Enums']["claim_state"],"trip_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id"?: string | null,"hold_id"?: string | null,"id"?: never,"seat_no": string,"show_id"?: string | null,"state": Database["public"]['Enums']["claim_state"],"trip_id"?: string | null
                  }
                  Update: {
                    "booking_id"?: string | null,"hold_id"?: string | null,"id"?: never,"seat_no"?: string,"show_id"?: string | null,"state"?: Database["public"]['Enums']["claim_state"],"trip_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "seat_claims_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "seat_claims_hold_id_fkey"
      columns: ["hold_id"]
isOneToOne: false
      referencedRelation: "seat_holds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "seat_claims_show_id_fkey"
      columns: ["show_id"]
isOneToOne: false
      referencedRelation: "shows"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "seat_claims_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "bus_trips"
      referencedColumns: ["id"]
    }
                  ]
                },"seat_holds": {
                  Row: {
                    "created_at": string,"expires_at": string,"holder_id": string,"id": string,"show_id": string | null,"trip_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at": string,"holder_id": string,"id"?: string,"show_id"?: string | null,"trip_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string,"holder_id"?: string,"id"?: string,"show_id"?: string | null,"trip_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "seat_holds_show_id_fkey"
      columns: ["show_id"]
isOneToOne: false
      referencedRelation: "shows"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "seat_holds_trip_id_fkey"
      columns: ["trip_id"]
isOneToOne: false
      referencedRelation: "bus_trips"
      referencedColumns: ["id"]
    }
                  ]
                },"seat_layouts": {
                  Row: {
                    "id": string,"kind": Database["public"]['Enums']["booking_kind"],"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"kind": Database["public"]['Enums']["booking_kind"],"name": string
                  }
                  Update: {
                    "id"?: string,"kind"?: Database["public"]['Enums']["booking_kind"],"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"shows": {
                  Row: {
                    "base_price_inr": number,"ends_at": string,"id": string,"layout_id": string,"movie_id": string,"screen_name": string,"starts_at": string,"theatre_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_price_inr": number,"ends_at": string,"id": string,"layout_id": string,"movie_id": string,"screen_name": string,"starts_at": string,"theatre_id": string
                  }
                  Update: {
                    "base_price_inr"?: number,"ends_at"?: string,"id"?: string,"layout_id"?: string,"movie_id"?: string,"screen_name"?: string,"starts_at"?: string,"theatre_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shows_layout_id_fkey"
      columns: ["layout_id"]
isOneToOne: false
      referencedRelation: "seat_layouts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shows_movie_id_fkey"
      columns: ["movie_id"]
isOneToOne: false
      referencedRelation: "movies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shows_theatre_id_fkey"
      columns: ["theatre_id"]
isOneToOne: false
      referencedRelation: "theatres"
      referencedColumns: ["id"]
    }
                  ]
                },"theatres": {
                  Row: {
                    "area": string,"city_id": string,"features": (string)[],"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area": string,"city_id": string,"features"?: (string)[],"id": string,"name": string
                  }
                  Update: {
                    "area"?: string,"city_id"?: string,"features"?: (string)[],"id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "theatres_city_id_fkey"
      columns: ["city_id"]
isOneToOne: false
      referencedRelation: "cities"
      referencedColumns: ["id"]
    }
                  ]
                },"ticket_deliveries": {
                  Row: {
                    "attempts": number,"booking_id": string,"failure": string | null,"message_id": string | null,"phone": string,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"booking_id": string,"failure"?: string | null,"message_id"?: string | null,"phone": string,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "attempts"?: number,"booking_id"?: string,"failure"?: string | null,"message_id"?: string | null,"phone"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ticket_deliveries_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: true
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "claim_ticket_delivery":
{ Args: { "p_code": string,"p_user_id": string }; Returns: {
              "booking_id": string,"phone": string
            }[]
                           },
"confirm_booking":
{ Args: { "p_token_hash": string,"p_user_id": string }; Returns: {
              "already_confirmed": boolean,"booking_code": string
            }[]
                           },
"confirm_cancellation":
{ Args: { "p_token_hash": string,"p_user_id": string }; Returns: {
              "already_confirmed": boolean,"booking_code": string,"refund_inr": number
            }[]
                           },
"get_seat_map":
{ Args: { "p_holder_id": string,"p_show_id": string,"p_trip_id": string }; Returns: {
              "category": string,"col_no": number,"deck": string,"price_factor": number,"row_no": number,"seat_no": string,"status": string
            }[]
                           },
"hold_seats":
{ Args: { "p_holder_id": string,"p_seats": (string)[],"p_show_id": string,"p_trip_id": string }; Returns: {
              "expires_at": string,"hold_id": string
            }[]
                           },
"new_booking_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"release_hold":
{ Args: { "p_holder_id": string }; Returns: undefined
                           },
"search_bus_trips":
{ Args: { "p_date": string,"p_from": string,"p_to": string }; Returns: {
              "amenities": (string)[],"arrives_at": string,"base_fare_inr": number,"bus_type": string,"departs_at": string,"distance_km": number,"id": string,"is_ac": boolean,"is_sleeper": boolean,"min_factor": number,"operator_name": string,"operator_rating": number,"seats_left": number,"total_seats": number
            }[]
                           },
"search_shows":
{ Args: { "p_city": string,"p_date": string,"p_movie": string }; Returns: {
              "base_price_inr": number,"ends_at": string,"id": string,"min_factor": number,"screen_name": string,"seats_left": number,"starts_at": string,"theatre_area": string,"theatre_features": (string)[],"theatre_id": string,"theatre_name": string,"total_seats": number
            }[]
                           }
          }
          Enums: {
            "booking_kind": "bus"|"movie"|"ride","booking_status": "confirmed"|"cancelled","claim_state": "held"|"booked","intent_action": "book"|"cancel"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "booking_kind": ["bus", "movie", "ride"],"booking_status": ["confirmed", "cancelled"],"claim_state": ["held", "booked"],"intent_action": ["book", "cancel"]
          }
        }
} as const
