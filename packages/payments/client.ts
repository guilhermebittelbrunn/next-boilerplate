import Stripe from "stripe";

export const STRIPE_API_VERSION = "2025-09-30.clover";

export const createStripeClient = (secretKey: string): Stripe =>
    new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
