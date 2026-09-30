/**
 * Socket event names and param keys for LIVE module.
 * Must stay in sync with Flutter app: socket_events.dart / socket_params.dart
 * so app and web communicate correctly.
 */

// Event names (emit + listen)
export const SocketEvents = {
  liveRoomJoin: 'liveRoomJoin',
  liveJoinerCount: 'liveJoinerCount',
  removeLiveJoiner: 'removeLiveJoiner',
  liveStreamEnd: 'liveStreamEnd',
  liveCommentBroadcast: 'liveCommentBroadcast',
  liveGiftSent: 'liveGiftSent',
  liveGiftReceived: 'liveGiftReceived',
  liveStreamStatusCheck: 'liveStreamStatusCheck',
  insufficientCoins: 'insufficientCoins',
};

// Param keys for payloads (same as Dart SocketParams)
export const SocketParams = {
  liveHistoryId: 'liveHistoryId',
  userId: 'userId',
  hostId: 'hostId',
  userName: 'userName',
  userImage: 'userImage',
  commentText: 'commentText',
  senderId: 'senderId',
  receiverId: 'receiverId',
  giftId: 'giftId',
  giftCount: 'giftCount',
  giftUrl: 'giftUrl',
  giftType: 'giftType',
  callerName: 'callerName',
  svgaThumbUrl: 'svgaThumbUrl',
  giftImage: 'giftImage',
  liveStatus: 'liveStatus',
};
