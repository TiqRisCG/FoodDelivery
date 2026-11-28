export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresAtUtc?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  role: string;
}

export interface RestaurantDto {
  id: string;
  name: string;
  description?: string;
  city?: string;
  district?: string;
  minOrderAmount?: number;
  minimumOrderAmount?: number;
  deliveryFee?: number;
  estimatedDeliveryMinutes?: number;
  isOpen?: boolean;
}

export interface MenuItemDto {
  id: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
  preparationMinutes?: number;
  isAvailable?: boolean;
}

export interface MenuCategoryDto {
  id: string;
  name: string;
  displayOrder: number;
  items: MenuItemDto[];
}

export interface RestaurantDetailDto extends RestaurantDto {
  fullAddress?: string;
  phoneNumber?: string;
  categories: MenuCategoryDto[];
}

export interface CartItemDto {
  id?: string;
  menuItemId: string;
  menuItemName?: string;
  name?: string;
  unitPrice?: number;
  price?: number;
  quantity: number;
  totalPrice?: number;
}

export interface CartDto {
  id?: string;
  restaurantId?: string;
  restaurantName?: string;
  items: CartItemDto[];
  subTotal?: number;
  totalAmount?: number;
}

export interface OrderItemDto {
  menuItemId: string;
  menuItemName?: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderDto {
  id: string;
  orderNumber?: string;
  restaurantId: string;
  restaurantName?: string;
  deliveryTitle?: string;
  deliveryCity?: string;
  deliveryDistrict?: string;
  deliveryFullAddress?: string;
  subTotal?: number;
  deliveryFee?: number;
  status: string;
  totalAmount: number;
  customerNote?: string;
  createdAtUtc: string;
  deliveredAtUtc?: string | null;
  items?: OrderItemDto[];
}

export interface AddressDto {
  id: string;
  title: string;
  city: string;
  district: string;
  fullAddress: string;
  latitude?: number | null;
  longitude?: number | null;
  isDefault: boolean;
}

export interface CreateAddressRequest {
  title: string;
  city: string;
  district: string;
  fullAddress: string;
  latitude?: number | null;
  longitude?: number | null;
  isDefault: boolean;
}

export interface CreatePaymentRequest {
  orderId: string;
  method: string;
}

export interface PaymentDto {
  id: string;
  orderId: string;
  amount: number;
  method: string;
  status: string;
  paidAtUtc?: string;
}

export interface CreateReviewRequest {
  orderId: string;
  rating: number;
  comment?: string | null;
}

export interface ReviewDto {
  id: string;
  orderId?: string;
  userId?: string;
  userFullName?: string;
  customerName?: string;
  rating: number;
  comment?: string;
  createdAtUtc: string;
}

export interface RestaurantReviewsSummaryDto {
  restaurantId: string;
  averageRating: number;
  totalReviews?: number;
  reviewCount?: number;
  reviews: ReviewDto[];
}

export interface CreateRestaurantRequest {
  name: string;
  description?: string | null;
  phoneNumber: string;
  city: string;
  district: string;
  fullAddress: string;
  minOrderAmount: number;
  deliveryFee: number;
  estimatedDeliveryMinutes: number;
  openingTime: string;
  closingTime: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface CreateMenuCategoryRequest {
  name: string;
  displayOrder: number;
}

export interface CreateMenuItemRequest {
  name: string;
  description?: string | null;
  price: number;
  imageUrl?: string | null;
  preparationMinutes: number;
}