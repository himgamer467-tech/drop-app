module drop_app::collectibles;

use drop_app::admin::AdminCap;
use std::string::String;
use sui::display_registry::{Self, DisplayRegistry};
use sui::event;
use sui::package::{Self, Publisher};

public struct COLLECTIBLES has drop {}

/// `official` is true only for drops minted by the Drop App admin.
public struct Collectible has key, store { id: UID, name: String, image_url: String, official: bool }

public struct Minted has copy, drop { id: ID, recipient: address, official: bool }

fun init(otw: COLLECTIBLES, ctx: &mut TxContext) {
    transfer::public_transfer(package::claim(otw, ctx), ctx.sender());
}

/// Run once after publishing: registers how wallets render a Collectible.
/// `init` cannot do this because the display registry is a shared object (0xd).
public fun setup_display(registry: &mut DisplayRegistry, publisher: &mut Publisher, ctx: &mut TxContext) {
    let (mut d, cap) = display_registry::new_with_publisher<Collectible>(registry, publisher, ctx);
    d.set(&cap, b"name".to_string(), b"{name}".to_string());
    d.set(&cap, b"image_url".to_string(), b"{image_url}".to_string());
    d.set(&cap, b"description".to_string(), b"A Drop App collectible".to_string());
    d.share();
    transfer::public_transfer(cap, ctx.sender());
}

fun mint(name: String, image_url: String, official: bool, recipient: address, ctx: &mut TxContext) {
    let c = Collectible { id: object::new(ctx), name, image_url, official };
    event::emit(Minted { id: object::id(&c), recipient, official });
    transfer::public_transfer(c, recipient);
}

/// Anyone may mint an unofficial souvenir to their own wallet.
public fun mint_souvenir(name: String, image_url: String, ctx: &mut TxContext) {
    let sender = ctx.sender();
    mint(name, image_url, false, sender, ctx);
}

public fun mint_official(_: &AdminCap, name: String, image_url: String, recipient: address, ctx: &mut TxContext) {
    mint(name, image_url, true, recipient, ctx);
}

public fun is_official(c: &Collectible): bool { c.official }
