/// <reference path="../.astro/types.d.ts" />

declare namespace App {
  interface Locals {
    admin: {
      id: number;
      username: string;
      display_name: string;
      avatar_url: string | null;
    } | null;
  }
}
