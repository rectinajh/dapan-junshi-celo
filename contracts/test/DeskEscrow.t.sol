// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {DeskEscrow} from "../src/DeskEscrow.sol";
import {MockUSDT} from "../src/MockUSDT.sol";

contract DeskEscrowNativeTest is Test {
    DeskEscrow escrow;
    uint256 oraclePk = 0xA11CE;
    address oracle;
    address a;
    address b;
    address c;
    address counselor;
    bytes32 tableId = keccak256("table-native");

    function setUp() public {
        a = makeAddr("seatA");
        b = makeAddr("seatB");
        c = makeAddr("seatC");
        counselor = makeAddr("counselor");
        oracle = vm.addr(oraclePk);
        escrow = new DeskEscrow(address(0), oracle);
        vm.deal(a, 100 ether);
        vm.deal(b, 100 ether);
        vm.deal(c, 100 ether);
    }

    function _open(uint256 stake, uint256 autoLimit, uint16 bps) internal {
        escrow.openTable(tableId, [a, b, c], stake, autoLimit, bps, counselor);
    }

    function _depositAll(uint256 stake) internal {
        vm.prank(a);
        escrow.deposit{value: stake}(tableId, 0);
        vm.prank(b);
        escrow.deposit{value: stake}(tableId, 1);
        vm.prank(c);
        escrow.deposit{value: stake}(tableId, 2);
    }

    function _sign(
        bytes32 boardHash,
        address winner,
        bool e0,
        bool e1,
        bool e2,
        DeskEscrow.Reason reason,
        uint256 deadline
    ) internal view returns (bytes memory) {
        bytes32 structHash = keccak256(
            abi.encode(escrow.SETTLE_TYPEHASH(), tableId, boardHash, winner, e0, e1, e2, uint8(reason), deadline)
        );
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", escrow.domainSeparator(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(oraclePk, digest);
        return abi.encodePacked(r, s, v);
    }

    function testNativeAutoSettleCommission() public {
        uint256 stake = 1 ether;
        _open(stake, 100 ether, 500);
        _depositAll(stake);
        uint256 aBefore = a.balance;
        uint256 deadline = block.timestamp + 1 hours;
        bytes32 boardHash = keccak256("board");
        bytes memory sig = _sign(boardHash, a, false, true, true, DeskEscrow.Reason.Endgame, deadline);
        escrow.settle(tableId, boardHash, a, [false, true, true], DeskEscrow.Reason.Endgame, deadline, sig);
        uint256 pot = 3 ether;
        uint256 commission = (pot * 500) / 10_000;
        assertEq(counselor.balance, commission);
        assertEq(a.balance, aBefore + (pot - commission));
        assertEq(address(escrow).balance, 0);
    }

    function testNativeOverLimitApprove() public {
        uint256 stake = 10 ether;
        _open(stake, 20 ether, 0);
        _depositAll(stake);
        uint256 deadline = block.timestamp + 1 hours;
        bytes32 boardHash = keccak256("board2");
        bytes memory sig = _sign(boardHash, b, true, false, true, DeskEscrow.Reason.Elim, deadline);
        escrow.settle(tableId, boardHash, b, [true, false, true], DeskEscrow.Reason.Elim, deadline, sig);
        assertEq(address(escrow).balance, 30 ether);
        uint256 bBefore = b.balance;
        escrow.approveSettlement(tableId);
        assertEq(address(escrow).balance, 0);
        assertGt(b.balance, bBefore);
    }
}

contract DeskEscrowERC20Test is Test {
    MockUSDT usdt;
    DeskEscrow escrow;
    uint256 oraclePk = 0xA11CE;
    address oracle;
    address a = address(0xA);
    address b = address(0xB);
    address c = address(0xC);
    address counselor = address(0xC0);
    bytes32 tableId = keccak256("table-erc20");

    function setUp() public {
        oracle = vm.addr(oraclePk);
        usdt = new MockUSDT();
        escrow = new DeskEscrow(address(usdt), oracle);
        usdt.mint(a, 1_000_000e6);
        usdt.mint(b, 1_000_000e6);
        usdt.mint(c, 1_000_000e6);
    }

    function testErc20Settle() public {
        uint256 stake = 1e6;
        escrow.openTable(tableId, [a, b, c], stake, 100e6, 0, counselor);
        vm.startPrank(a);
        usdt.approve(address(escrow), stake);
        escrow.deposit(tableId, 0);
        vm.stopPrank();
        vm.startPrank(b);
        usdt.approve(address(escrow), stake);
        escrow.deposit(tableId, 1);
        vm.stopPrank();
        vm.startPrank(c);
        usdt.approve(address(escrow), stake);
        escrow.deposit(tableId, 2);
        vm.stopPrank();

        uint256 deadline = block.timestamp + 1 hours;
        bytes32 boardHash = keccak256("e");
        bytes32 structHash = keccak256(
            abi.encode(escrow.SETTLE_TYPEHASH(), tableId, boardHash, a, false, true, true, uint8(0), deadline)
        );
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", escrow.domainSeparator(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(oraclePk, digest);
        escrow.settle(
            tableId, boardHash, a, [false, true, true], DeskEscrow.Reason.Endgame, deadline, abi.encodePacked(r, s, v)
        );
        assertEq(usdt.balanceOf(address(escrow)), 0);
    }
}
