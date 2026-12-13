/// On-chain reward claims. The backend decides eligibility; the admin records an
/// allocation and only its recipient can claim it, exactly once.
module drop_app::rewards;

use drop_app::admin::AdminCap;
use sui::event;
use sui::table::{Self, Table};

const EAlreadyAllocated: u64 = 0;
const ENotAllocated: u64 = 1;
const ENotRecipient: u64 = 2;
const EAlreadyClaimed: u64 = 3;

public struct Allocation has store { recipient: address, amount: u64, claimed: bool }

public struct RewardBoard has key { id: UID, allocations: Table<vector<u8>, Allocation> }

public struct RewardReceipt has key { id: UID, claim_id: vector<u8>, amount: u64 }

public struct RewardClaimed has copy, drop { claim_id: vector<u8>, recipient: address, amount: u64 }

public fun create_board(_: &AdminCap, ctx: &mut TxContext) {
    transfer::share_object(RewardBoard { id: object::new(ctx), allocations: table::new(ctx) });
}

public fun allocate(_: &AdminCap, board: &mut RewardBoard, claim_id: vector<u8>, recipient: address, amount: u64) {
    assert!(!board.allocations.contains(claim_id), EAlreadyAllocated);
    board.allocations.add(claim_id, Allocation { recipient, amount, claimed: false });
}

public fun claim(board: &mut RewardBoard, claim_id: vector<u8>, ctx: &mut TxContext) {
    assert!(board.allocations.contains(claim_id), ENotAllocated);
    let a = &mut board.allocations[claim_id];
    assert!(a.recipient == ctx.sender(), ENotRecipient);
    assert!(!a.claimed, EAlreadyClaimed);
    a.claimed = true;
    let amount = a.amount;
    event::emit(RewardClaimed { claim_id, recipient: ctx.sender(), amount });
    transfer::transfer(RewardReceipt { id: object::new(ctx), claim_id, amount }, ctx.sender());
}
