/**
 * Socket event names and param keys for CHAT module.
 * Must stay in sync with Dart: dart/socket_events.dart (jsonEncode = JSON.stringify).
 */

export const ChatSocketEvents = {
  messageSent: 'chatMessageSent',
  messageSeen: 'chatMessageSeen',
  chatGiftSent: 'chatGiftSent',
  insufficientCoins: 'insufficientCoins',
};

export const ChatSocketParams = {
  data: 'data',
  messageId: 'messageId',
  chatTopicId: 'chatTopicId',
  senderId: 'senderId',
  receiverId: 'receiverId',
  message: 'message',
  messageType: 'messageType',
  senderRole: 'senderRole',
  receiverRole: 'receiverRole',
  date: 'date',
  giftId: 'giftId',
  giftCount: 'giftCount',
  giftUrl: 'giftUrl',
  giftType: 'giftType',
  giftsvgaImage: 'giftsvgaImage',
  giftImage: 'giftImage',
  userName: 'userName',
  userImage: 'userImage',
};

/** Message types: 1 = text, 2 = image, 3 = audio, 4 = gift */
export const CHAT_MESSAGE_TYPE = {
  TEXT: 1,
  IMAGE: 2,
  AUDIO: 3,
  GIFT: 4,
};
