import * as protoscript from "protoscript";
export const EventType = {
  EVENT_TYPE_UNSPECIFIED: "EVENT_TYPE_UNSPECIFIED",
  EVENT_TYPE_TOURNAMENT: "EVENT_TYPE_TOURNAMENT",
  EVENT_TYPE_LOCAL: "EVENT_TYPE_LOCAL",
  EVENT_TYPE_ONLINE: "EVENT_TYPE_ONLINE",
  EVENT_TYPE_PANTHEON: "EVENT_TYPE_PANTHEON",
  EVENT_TYPE_ONLINE_TOURNAMENT: "EVENT_TYPE_ONLINE_TOURNAMENT",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "EVENT_TYPE_UNSPECIFIED";
      }
      case 1: {
        return "EVENT_TYPE_TOURNAMENT";
      }
      case 2: {
        return "EVENT_TYPE_LOCAL";
      }
      case 3: {
        return "EVENT_TYPE_ONLINE";
      }
      case 4: {
        return "EVENT_TYPE_PANTHEON";
      }
      case 5: {
        return "EVENT_TYPE_ONLINE_TOURNAMENT";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "EVENT_TYPE_UNSPECIFIED": {
        return 0;
      }
      case "EVENT_TYPE_TOURNAMENT": {
        return 1;
      }
      case "EVENT_TYPE_LOCAL": {
        return 2;
      }
      case "EVENT_TYPE_ONLINE": {
        return 3;
      }
      case "EVENT_TYPE_PANTHEON": {
        return 4;
      }
      case "EVENT_TYPE_ONLINE_TOURNAMENT": {
        return 5;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const TournamentGamesStatus = {
  TOURNAMENT_GAMES_STATUS_UNSPECIFIED: "TOURNAMENT_GAMES_STATUS_UNSPECIFIED",
  TOURNAMENT_GAMES_STATUS_SEATING_READY: "TOURNAMENT_GAMES_STATUS_SEATING_READY",
  TOURNAMENT_GAMES_STATUS_STARTED: "TOURNAMENT_GAMES_STATUS_STARTED",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "TOURNAMENT_GAMES_STATUS_UNSPECIFIED";
      }
      case 1: {
        return "TOURNAMENT_GAMES_STATUS_SEATING_READY";
      }
      case 2: {
        return "TOURNAMENT_GAMES_STATUS_STARTED";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "TOURNAMENT_GAMES_STATUS_UNSPECIFIED": {
        return 0;
      }
      case "TOURNAMENT_GAMES_STATUS_SEATING_READY": {
        return 1;
      }
      case "TOURNAMENT_GAMES_STATUS_STARTED": {
        return 2;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const RoundOutcome = {
  ROUND_OUTCOME_UNSPECIFIED: "ROUND_OUTCOME_UNSPECIFIED",
  ROUND_OUTCOME_RON: "ROUND_OUTCOME_RON",
  ROUND_OUTCOME_TSUMO: "ROUND_OUTCOME_TSUMO",
  ROUND_OUTCOME_DRAW: "ROUND_OUTCOME_DRAW",
  ROUND_OUTCOME_ABORT: "ROUND_OUTCOME_ABORT",
  ROUND_OUTCOME_CHOMBO: "ROUND_OUTCOME_CHOMBO",
  ROUND_OUTCOME_NAGASHI: "ROUND_OUTCOME_NAGASHI",
  ROUND_OUTCOME_MULTIRON: "ROUND_OUTCOME_MULTIRON",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "ROUND_OUTCOME_UNSPECIFIED";
      }
      case 1: {
        return "ROUND_OUTCOME_RON";
      }
      case 2: {
        return "ROUND_OUTCOME_TSUMO";
      }
      case 3: {
        return "ROUND_OUTCOME_DRAW";
      }
      case 4: {
        return "ROUND_OUTCOME_ABORT";
      }
      case 5: {
        return "ROUND_OUTCOME_CHOMBO";
      }
      case 6: {
        return "ROUND_OUTCOME_NAGASHI";
      }
      case 7: {
        return "ROUND_OUTCOME_MULTIRON";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "ROUND_OUTCOME_UNSPECIFIED": {
        return 0;
      }
      case "ROUND_OUTCOME_RON": {
        return 1;
      }
      case "ROUND_OUTCOME_TSUMO": {
        return 2;
      }
      case "ROUND_OUTCOME_DRAW": {
        return 3;
      }
      case "ROUND_OUTCOME_ABORT": {
        return 4;
      }
      case "ROUND_OUTCOME_CHOMBO": {
        return 5;
      }
      case "ROUND_OUTCOME_NAGASHI": {
        return 6;
      }
      case "ROUND_OUTCOME_MULTIRON": {
        return 7;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const SessionStatus = {
  SESSION_STATUS_UNSPECIFIED: "SESSION_STATUS_UNSPECIFIED",
  SESSION_STATUS_INPROGRESS: "SESSION_STATUS_INPROGRESS",
  SESSION_STATUS_PREFINISHED: "SESSION_STATUS_PREFINISHED",
  SESSION_STATUS_FINISHED: "SESSION_STATUS_FINISHED",
  SESSION_STATUS_CANCELLED: "SESSION_STATUS_CANCELLED",
  SESSION_STATUS_PLANNED: "SESSION_STATUS_PLANNED",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "SESSION_STATUS_UNSPECIFIED";
      }
      case 1: {
        return "SESSION_STATUS_INPROGRESS";
      }
      case 2: {
        return "SESSION_STATUS_PREFINISHED";
      }
      case 3: {
        return "SESSION_STATUS_FINISHED";
      }
      case 4: {
        return "SESSION_STATUS_CANCELLED";
      }
      case 5: {
        return "SESSION_STATUS_PLANNED";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "SESSION_STATUS_UNSPECIFIED": {
        return 0;
      }
      case "SESSION_STATUS_INPROGRESS": {
        return 1;
      }
      case "SESSION_STATUS_PREFINISHED": {
        return 2;
      }
      case "SESSION_STATUS_FINISHED": {
        return 3;
      }
      case "SESSION_STATUS_CANCELLED": {
        return 4;
      }
      case "SESSION_STATUS_PLANNED": {
        return 5;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const WindShuffleMode = {
  WIND_SHUFFLE_MODE_UNSPECIFIED: "WIND_SHUFFLE_MODE_UNSPECIFIED",
  WIND_SHUFFLE_MODE_RANDOM: "WIND_SHUFFLE_MODE_RANDOM",
  WIND_SHUFFLE_MODE_BALANCED: "WIND_SHUFFLE_MODE_BALANCED",
  WIND_SHUFFLE_MODE_PRESCRIPTED: "WIND_SHUFFLE_MODE_PRESCRIPTED",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "WIND_SHUFFLE_MODE_UNSPECIFIED";
      }
      case 1: {
        return "WIND_SHUFFLE_MODE_RANDOM";
      }
      case 2: {
        return "WIND_SHUFFLE_MODE_BALANCED";
      }
      case 3: {
        return "WIND_SHUFFLE_MODE_PRESCRIPTED";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "WIND_SHUFFLE_MODE_UNSPECIFIED": {
        return 0;
      }
      case "WIND_SHUFFLE_MODE_RANDOM": {
        return 1;
      }
      case "WIND_SHUFFLE_MODE_BALANCED": {
        return 2;
      }
      case "WIND_SHUFFLE_MODE_PRESCRIPTED": {
        return 3;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const UmaType = {
  UMA_TYPE_UNSPECIFIED: "UMA_TYPE_UNSPECIFIED",
  UMA_TYPE_UMA_SIMPLE: "UMA_TYPE_UMA_SIMPLE",
  UMA_TYPE_UMA_COMPLEX: "UMA_TYPE_UMA_COMPLEX",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "UMA_TYPE_UNSPECIFIED";
      }
      case 1: {
        return "UMA_TYPE_UMA_SIMPLE";
      }
      case 2: {
        return "UMA_TYPE_UMA_COMPLEX";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "UMA_TYPE_UNSPECIFIED": {
        return 0;
      }
      case "UMA_TYPE_UMA_SIMPLE": {
        return 1;
      }
      case "UMA_TYPE_UMA_COMPLEX": {
        return 2;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const EndingPolicy = {
  ENDING_POLICY_EP_UNSPECIFIED: "ENDING_POLICY_EP_UNSPECIFIED",
  ENDING_POLICY_EP_ONE_MORE_HAND: "ENDING_POLICY_EP_ONE_MORE_HAND",
  ENDING_POLICY_EP_END_AFTER_HAND: "ENDING_POLICY_EP_END_AFTER_HAND",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "ENDING_POLICY_EP_UNSPECIFIED";
      }
      case 1: {
        return "ENDING_POLICY_EP_ONE_MORE_HAND";
      }
      case 2: {
        return "ENDING_POLICY_EP_END_AFTER_HAND";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "ENDING_POLICY_EP_UNSPECIFIED": {
        return 0;
      }
      case "ENDING_POLICY_EP_ONE_MORE_HAND": {
        return 1;
      }
      case "ENDING_POLICY_EP_END_AFTER_HAND": {
        return 2;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const PlatformType = {
  PLATFORM_TYPE_UNSPECIFIED: "PLATFORM_TYPE_UNSPECIFIED",
  PLATFORM_TYPE_TENHOUNET: "PLATFORM_TYPE_TENHOUNET",
  PLATFORM_TYPE_MAHJONGSOUL: "PLATFORM_TYPE_MAHJONGSOUL",
  PLATFORM_TYPE_RONIN: "PLATFORM_TYPE_RONIN",
  PLATFORM_TYPE_PANTHEON: "PLATFORM_TYPE_PANTHEON",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "PLATFORM_TYPE_UNSPECIFIED";
      }
      case 1: {
        return "PLATFORM_TYPE_TENHOUNET";
      }
      case 2: {
        return "PLATFORM_TYPE_MAHJONGSOUL";
      }
      case 3: {
        return "PLATFORM_TYPE_RONIN";
      }
      case 4: {
        return "PLATFORM_TYPE_PANTHEON";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "PLATFORM_TYPE_UNSPECIFIED": {
        return 0;
      }
      case "PLATFORM_TYPE_TENHOUNET": {
        return 1;
      }
      case "PLATFORM_TYPE_MAHJONGSOUL": {
        return 2;
      }
      case "PLATFORM_TYPE_RONIN": {
        return 3;
      }
      case "PLATFORM_TYPE_PANTHEON": {
        return 4;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const TurnDuration = {
  TURN_DURATION_UNSPECIFIED: "TURN_DURATION_UNSPECIFIED",
  TURN_DURATION_60_20: "TURN_DURATION_60_20",
  TURN_DURATION_30_10: "TURN_DURATION_30_10",
  TURN_DURATION_20_5: "TURN_DURATION_20_5",
  TURN_DURATION_10_3: "TURN_DURATION_10_3",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "TURN_DURATION_UNSPECIFIED";
      }
      case 1: {
        return "TURN_DURATION_60_20";
      }
      case 2: {
        return "TURN_DURATION_30_10";
      }
      case 3: {
        return "TURN_DURATION_20_5";
      }
      case 4: {
        return "TURN_DURATION_10_3";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "TURN_DURATION_UNSPECIFIED": {
        return 0;
      }
      case "TURN_DURATION_60_20": {
        return 1;
      }
      case "TURN_DURATION_30_10": {
        return 2;
      }
      case "TURN_DURATION_20_5": {
        return 3;
      }
      case "TURN_DURATION_10_3": {
        return 4;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const EventAdmin = {
  /**
   * Serializes EventAdmin to protobuf.
   */
  encode: function(msg) {
    return EventAdmin._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes EventAdmin from protobuf.
   */
  decode: function(bytes) {
    return EventAdmin._readMessage(
      EventAdmin.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes EventAdmin with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ruleId: 0,
      personId: 0,
      personName: "",
      hasAvatar: false,
      lastUpdate: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ruleId) {
      writer.writeInt32(1, msg.ruleId);
    }
    if (msg.personId) {
      writer.writeInt32(2, msg.personId);
    }
    if (msg.personName) {
      writer.writeString(3, msg.personName);
    }
    if (msg.hasAvatar) {
      writer.writeBool(4, msg.hasAvatar);
    }
    if (msg.lastUpdate) {
      writer.writeString(5, msg.lastUpdate);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.ruleId = reader.readInt32();
          break;
        }
        case 2: {
          msg.personId = reader.readInt32();
          break;
        }
        case 3: {
          msg.personName = reader.readString();
          break;
        }
        case 4: {
          msg.hasAvatar = reader.readBool();
          break;
        }
        case 5: {
          msg.lastUpdate = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const EventReferee = {
  /**
   * Serializes EventReferee to protobuf.
   */
  encode: function(msg) {
    return EventReferee._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes EventReferee from protobuf.
   */
  decode: function(bytes) {
    return EventReferee._readMessage(
      EventReferee.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes EventReferee with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ruleId: 0,
      personId: 0,
      personName: "",
      hasAvatar: false,
      lastUpdate: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ruleId) {
      writer.writeInt32(1, msg.ruleId);
    }
    if (msg.personId) {
      writer.writeInt32(2, msg.personId);
    }
    if (msg.personName) {
      writer.writeString(3, msg.personName);
    }
    if (msg.hasAvatar) {
      writer.writeBool(4, msg.hasAvatar);
    }
    if (msg.lastUpdate) {
      writer.writeString(5, msg.lastUpdate);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.ruleId = reader.readInt32();
          break;
        }
        case 2: {
          msg.personId = reader.readInt32();
          break;
        }
        case 3: {
          msg.personName = reader.readString();
          break;
        }
        case 4: {
          msg.hasAvatar = reader.readBool();
          break;
        }
        case 5: {
          msg.lastUpdate = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const Person = {
  /**
   * Serializes Person to protobuf.
   */
  encode: function(msg) {
    return Person._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes Person from protobuf.
   */
  decode: function(bytes) {
    return Person._readMessage(
      Person.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes Person with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      city: "",
      tenhouId: "",
      title: "",
      hasAvatar: false,
      lastUpdate: "",
      roninId: "",
      nickname: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeInt32(1, msg.id);
    }
    if (msg.city) {
      writer.writeString(2, msg.city);
    }
    if (msg.tenhouId) {
      writer.writeString(3, msg.tenhouId);
    }
    if (msg.title) {
      writer.writeString(4, msg.title);
    }
    if (msg.hasAvatar) {
      writer.writeBool(5, msg.hasAvatar);
    }
    if (msg.lastUpdate) {
      writer.writeString(6, msg.lastUpdate);
    }
    if (msg.roninId) {
      writer.writeString(7, msg.roninId);
    }
    if (msg.nickname != void 0) {
      writer.writeString(8, msg.nickname);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readInt32();
          break;
        }
        case 2: {
          msg.city = reader.readString();
          break;
        }
        case 3: {
          msg.tenhouId = reader.readString();
          break;
        }
        case 4: {
          msg.title = reader.readString();
          break;
        }
        case 5: {
          msg.hasAvatar = reader.readBool();
          break;
        }
        case 6: {
          msg.lastUpdate = reader.readString();
          break;
        }
        case 7: {
          msg.roninId = reader.readString();
          break;
        }
        case 8: {
          msg.nickname = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonEx = {
  /**
   * Serializes PersonEx to protobuf.
   */
  encode: function(msg) {
    return PersonEx._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonEx from protobuf.
   */
  decode: function(bytes) {
    return PersonEx._readMessage(
      PersonEx.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonEx with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      city: "",
      tenhouId: "",
      title: "",
      country: "",
      email: "",
      phone: "",
      hasAvatar: false,
      lastUpdate: "",
      msNickname: "",
      msAccountId: 0,
      telegramId: "",
      notifications: "",
      roninId: "",
      nickname: void 0,
      codeAccount: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeInt32(1, msg.id);
    }
    if (msg.city) {
      writer.writeString(2, msg.city);
    }
    if (msg.tenhouId) {
      writer.writeString(3, msg.tenhouId);
    }
    if (msg.title) {
      writer.writeString(4, msg.title);
    }
    if (msg.country) {
      writer.writeString(5, msg.country);
    }
    if (msg.email) {
      writer.writeString(6, msg.email);
    }
    if (msg.phone) {
      writer.writeString(7, msg.phone);
    }
    if (msg.hasAvatar) {
      writer.writeBool(9, msg.hasAvatar);
    }
    if (msg.lastUpdate) {
      writer.writeString(10, msg.lastUpdate);
    }
    if (msg.msNickname) {
      writer.writeString(11, msg.msNickname);
    }
    if (msg.msAccountId) {
      writer.writeInt32(12, msg.msAccountId);
    }
    if (msg.telegramId) {
      writer.writeString(13, msg.telegramId);
    }
    if (msg.notifications) {
      writer.writeString(14, msg.notifications);
    }
    if (msg.roninId) {
      writer.writeString(15, msg.roninId);
    }
    if (msg.nickname != void 0) {
      writer.writeString(16, msg.nickname);
    }
    if (msg.codeAccount != void 0) {
      writer.writeBool(17, msg.codeAccount);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readInt32();
          break;
        }
        case 2: {
          msg.city = reader.readString();
          break;
        }
        case 3: {
          msg.tenhouId = reader.readString();
          break;
        }
        case 4: {
          msg.title = reader.readString();
          break;
        }
        case 5: {
          msg.country = reader.readString();
          break;
        }
        case 6: {
          msg.email = reader.readString();
          break;
        }
        case 7: {
          msg.phone = reader.readString();
          break;
        }
        case 9: {
          msg.hasAvatar = reader.readBool();
          break;
        }
        case 10: {
          msg.lastUpdate = reader.readString();
          break;
        }
        case 11: {
          msg.msNickname = reader.readString();
          break;
        }
        case 12: {
          msg.msAccountId = reader.readInt32();
          break;
        }
        case 13: {
          msg.telegramId = reader.readString();
          break;
        }
        case 14: {
          msg.notifications = reader.readString();
          break;
        }
        case 15: {
          msg.roninId = reader.readString();
          break;
        }
        case 16: {
          msg.nickname = reader.readString();
          break;
        }
        case 17: {
          msg.codeAccount = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const Country = {
  /**
   * Serializes Country to protobuf.
   */
  encode: function(msg) {
    return Country._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes Country from protobuf.
   */
  decode: function(bytes) {
    return Country._readMessage(
      Country.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes Country with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      code: "",
      name: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.code) {
      writer.writeString(1, msg.code);
    }
    if (msg.name) {
      writer.writeString(2, msg.name);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.code = reader.readString();
          break;
        }
        case 2: {
          msg.name = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const Event = {
  /**
   * Serializes Event to protobuf.
   */
  encode: function(msg) {
    return Event._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes Event from protobuf.
   */
  decode: function(bytes) {
    return Event._readMessage(
      Event.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes Event with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      description: "",
      finished: false,
      isListed: false,
      isRatingShown: false,
      tournamentStarted: false,
      type: EventType._fromInt(0),
      isPrescripted: false,
      isTeam: false,
      hasSeries: false,
      withChips: false,
      minGamesCount: 0,
      achievementsShown: false,
      withYakitori: false,
      platformId: PlatformType._fromInt(0),
      allowManualAddReplay: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeInt32(1, msg.id);
    }
    if (msg.title) {
      writer.writeString(2, msg.title);
    }
    if (msg.description) {
      writer.writeString(3, msg.description);
    }
    if (msg.finished) {
      writer.writeBool(4, msg.finished);
    }
    if (msg.isListed) {
      writer.writeBool(5, msg.isListed);
    }
    if (msg.isRatingShown) {
      writer.writeBool(6, msg.isRatingShown);
    }
    if (msg.tournamentStarted) {
      writer.writeBool(7, msg.tournamentStarted);
    }
    if (msg.type && EventType._toInt(msg.type)) {
      writer.writeEnum(8, EventType._toInt(msg.type));
    }
    if (msg.isPrescripted) {
      writer.writeBool(9, msg.isPrescripted);
    }
    if (msg.isTeam) {
      writer.writeBool(10, msg.isTeam);
    }
    if (msg.hasSeries) {
      writer.writeBool(11, msg.hasSeries);
    }
    if (msg.withChips) {
      writer.writeBool(12, msg.withChips);
    }
    if (msg.minGamesCount) {
      writer.writeInt32(13, msg.minGamesCount);
    }
    if (msg.achievementsShown) {
      writer.writeBool(15, msg.achievementsShown);
    }
    if (msg.withYakitori) {
      writer.writeBool(16, msg.withYakitori);
    }
    if (msg.platformId && PlatformType._toInt(msg.platformId)) {
      writer.writeEnum(17, PlatformType._toInt(msg.platformId));
    }
    if (msg.allowManualAddReplay) {
      writer.writeBool(18, msg.allowManualAddReplay);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readInt32();
          break;
        }
        case 2: {
          msg.title = reader.readString();
          break;
        }
        case 3: {
          msg.description = reader.readString();
          break;
        }
        case 4: {
          msg.finished = reader.readBool();
          break;
        }
        case 5: {
          msg.isListed = reader.readBool();
          break;
        }
        case 6: {
          msg.isRatingShown = reader.readBool();
          break;
        }
        case 7: {
          msg.tournamentStarted = reader.readBool();
          break;
        }
        case 8: {
          msg.type = EventType._fromInt(reader.readEnum());
          break;
        }
        case 9: {
          msg.isPrescripted = reader.readBool();
          break;
        }
        case 10: {
          msg.isTeam = reader.readBool();
          break;
        }
        case 11: {
          msg.hasSeries = reader.readBool();
          break;
        }
        case 12: {
          msg.withChips = reader.readBool();
          break;
        }
        case 13: {
          msg.minGamesCount = reader.readInt32();
          break;
        }
        case 15: {
          msg.achievementsShown = reader.readBool();
          break;
        }
        case 16: {
          msg.withYakitori = reader.readBool();
          break;
        }
        case 17: {
          msg.platformId = PlatformType._fromInt(reader.readEnum());
          break;
        }
        case 18: {
          msg.allowManualAddReplay = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const MyEvent = {
  /**
   * Serializes MyEvent to protobuf.
   */
  encode: function(msg) {
    return MyEvent._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes MyEvent from protobuf.
   */
  decode: function(bytes) {
    return MyEvent._readMessage(
      MyEvent.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes MyEvent with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      description: "",
      isOnline: false,
      platformId: PlatformType._fromInt(0),
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeInt32(1, msg.id);
    }
    if (msg.title) {
      writer.writeString(2, msg.title);
    }
    if (msg.description) {
      writer.writeString(3, msg.description);
    }
    if (msg.isOnline) {
      writer.writeBool(4, msg.isOnline);
    }
    if (msg.platformId && PlatformType._toInt(msg.platformId)) {
      writer.writeEnum(5, PlatformType._toInt(msg.platformId));
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readInt32();
          break;
        }
        case 2: {
          msg.title = reader.readString();
          break;
        }
        case 3: {
          msg.description = reader.readString();
          break;
        }
        case 4: {
          msg.isOnline = reader.readBool();
          break;
        }
        case 5: {
          msg.platformId = PlatformType._fromInt(reader.readEnum());
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const GameConfig = {
  /**
   * Serializes GameConfig to protobuf.
   */
  encode: function(msg) {
    return GameConfig._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes GameConfig from protobuf.
   */
  decode: function(bytes) {
    return GameConfig._readMessage(
      GameConfig.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes GameConfig with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      rulesetTitle: "",
      eventTitle: "",
      eventDescription: "",
      eventStatHost: "",
      useTimer: false,
      usePenalty: false,
      gameDuration: 0,
      timezone: "",
      isOnline: false,
      isTeam: false,
      autoSeating: false,
      syncStart: false,
      syncEnd: false,
      allowPlayerAppend: false,
      seriesLength: 0,
      minGamesCount: 0,
      gamesStatus: TournamentGamesStatus._fromInt(0),
      hideResults: false,
      hideAddReplayButton: false,
      isPrescripted: false,
      isFinished: false,
      rulesetConfig: RulesetConfig.initialize(),
      lobbyId: 0,
      allowViewOtherTables: false,
      windShuffleMode: void 0,
      freeParticipation: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.rulesetTitle) {
      writer.writeString(10, msg.rulesetTitle);
    }
    if (msg.eventTitle) {
      writer.writeString(26, msg.eventTitle);
    }
    if (msg.eventDescription) {
      writer.writeString(27, msg.eventDescription);
    }
    if (msg.eventStatHost) {
      writer.writeString(28, msg.eventStatHost);
    }
    if (msg.useTimer) {
      writer.writeBool(29, msg.useTimer);
    }
    if (msg.usePenalty) {
      writer.writeBool(30, msg.usePenalty);
    }
    if (msg.gameDuration) {
      writer.writeInt32(34, msg.gameDuration);
    }
    if (msg.timezone) {
      writer.writeString(35, msg.timezone);
    }
    if (msg.isOnline) {
      writer.writeBool(36, msg.isOnline);
    }
    if (msg.isTeam) {
      writer.writeBool(37, msg.isTeam);
    }
    if (msg.autoSeating) {
      writer.writeBool(38, msg.autoSeating);
    }
    if (msg.syncStart) {
      writer.writeBool(39, msg.syncStart);
    }
    if (msg.syncEnd) {
      writer.writeBool(40, msg.syncEnd);
    }
    if (msg.allowPlayerAppend) {
      writer.writeBool(42, msg.allowPlayerAppend);
    }
    if (msg.seriesLength) {
      writer.writeInt32(45, msg.seriesLength);
    }
    if (msg.minGamesCount) {
      writer.writeInt32(46, msg.minGamesCount);
    }
    if (msg.gamesStatus && TournamentGamesStatus._toInt(msg.gamesStatus)) {
      writer.writeEnum(47, TournamentGamesStatus._toInt(msg.gamesStatus));
    }
    if (msg.hideResults) {
      writer.writeBool(48, msg.hideResults);
    }
    if (msg.hideAddReplayButton) {
      writer.writeBool(49, msg.hideAddReplayButton);
    }
    if (msg.isPrescripted) {
      writer.writeBool(50, msg.isPrescripted);
    }
    if (msg.isFinished) {
      writer.writeBool(52, msg.isFinished);
    }
    if (msg.rulesetConfig) {
      writer.writeMessage(53, msg.rulesetConfig, RulesetConfig._writeMessage);
    }
    if (msg.lobbyId) {
      writer.writeInt32(54, msg.lobbyId);
    }
    if (msg.allowViewOtherTables) {
      writer.writeBool(55, msg.allowViewOtherTables);
    }
    if (msg.windShuffleMode != void 0) {
      writer.writeEnum(56, WindShuffleMode._toInt(msg.windShuffleMode));
    }
    if (msg.freeParticipation) {
      writer.writeBool(57, msg.freeParticipation);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 10: {
          msg.rulesetTitle = reader.readString();
          break;
        }
        case 26: {
          msg.eventTitle = reader.readString();
          break;
        }
        case 27: {
          msg.eventDescription = reader.readString();
          break;
        }
        case 28: {
          msg.eventStatHost = reader.readString();
          break;
        }
        case 29: {
          msg.useTimer = reader.readBool();
          break;
        }
        case 30: {
          msg.usePenalty = reader.readBool();
          break;
        }
        case 34: {
          msg.gameDuration = reader.readInt32();
          break;
        }
        case 35: {
          msg.timezone = reader.readString();
          break;
        }
        case 36: {
          msg.isOnline = reader.readBool();
          break;
        }
        case 37: {
          msg.isTeam = reader.readBool();
          break;
        }
        case 38: {
          msg.autoSeating = reader.readBool();
          break;
        }
        case 39: {
          msg.syncStart = reader.readBool();
          break;
        }
        case 40: {
          msg.syncEnd = reader.readBool();
          break;
        }
        case 42: {
          msg.allowPlayerAppend = reader.readBool();
          break;
        }
        case 45: {
          msg.seriesLength = reader.readInt32();
          break;
        }
        case 46: {
          msg.minGamesCount = reader.readInt32();
          break;
        }
        case 47: {
          msg.gamesStatus = TournamentGamesStatus._fromInt(reader.readEnum());
          break;
        }
        case 48: {
          msg.hideResults = reader.readBool();
          break;
        }
        case 49: {
          msg.hideAddReplayButton = reader.readBool();
          break;
        }
        case 50: {
          msg.isPrescripted = reader.readBool();
          break;
        }
        case 52: {
          msg.isFinished = reader.readBool();
          break;
        }
        case 53: {
          reader.readMessage(msg.rulesetConfig, RulesetConfig._readMessage);
          break;
        }
        case 54: {
          msg.lobbyId = reader.readInt32();
          break;
        }
        case 55: {
          msg.allowViewOtherTables = reader.readBool();
          break;
        }
        case 56: {
          msg.windShuffleMode = WindShuffleMode._fromInt(reader.readEnum());
          break;
        }
        case 57: {
          msg.freeParticipation = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PlayerInRating = {
  /**
   * Serializes PlayerInRating to protobuf.
   */
  encode: function(msg) {
    return PlayerInRating._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PlayerInRating from protobuf.
   */
  decode: function(bytes) {
    return PlayerInRating._readMessage(
      PlayerInRating.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PlayerInRating with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      tenhouId: "",
      rating: 0,
      chips: 0,
      winnerZone: false,
      avgPlace: 0,
      avgScore: 0,
      gamesPlayed: 0,
      teamName: void 0,
      hasAvatar: false,
      lastUpdate: "",
      penaltiesAmount: 0,
      penaltiesCount: 0,
      roninId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeInt32(1, msg.id);
    }
    if (msg.title) {
      writer.writeString(2, msg.title);
    }
    if (msg.tenhouId) {
      writer.writeString(3, msg.tenhouId);
    }
    if (msg.rating) {
      writer.writeFloat(4, msg.rating);
    }
    if (msg.chips) {
      writer.writeInt32(5, msg.chips);
    }
    if (msg.winnerZone) {
      writer.writeBool(6, msg.winnerZone);
    }
    if (msg.avgPlace) {
      writer.writeFloat(7, msg.avgPlace);
    }
    if (msg.avgScore) {
      writer.writeFloat(8, msg.avgScore);
    }
    if (msg.gamesPlayed) {
      writer.writeInt32(9, msg.gamesPlayed);
    }
    if (msg.teamName != void 0) {
      writer.writeString(10, msg.teamName);
    }
    if (msg.hasAvatar) {
      writer.writeBool(11, msg.hasAvatar);
    }
    if (msg.lastUpdate) {
      writer.writeString(12, msg.lastUpdate);
    }
    if (msg.penaltiesAmount) {
      writer.writeFloat(13, msg.penaltiesAmount);
    }
    if (msg.penaltiesCount) {
      writer.writeInt32(14, msg.penaltiesCount);
    }
    if (msg.roninId) {
      writer.writeString(15, msg.roninId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readInt32();
          break;
        }
        case 2: {
          msg.title = reader.readString();
          break;
        }
        case 3: {
          msg.tenhouId = reader.readString();
          break;
        }
        case 4: {
          msg.rating = reader.readFloat();
          break;
        }
        case 5: {
          msg.chips = reader.readInt32();
          break;
        }
        case 6: {
          msg.winnerZone = reader.readBool();
          break;
        }
        case 7: {
          msg.avgPlace = reader.readFloat();
          break;
        }
        case 8: {
          msg.avgScore = reader.readFloat();
          break;
        }
        case 9: {
          msg.gamesPlayed = reader.readInt32();
          break;
        }
        case 10: {
          msg.teamName = reader.readString();
          break;
        }
        case 11: {
          msg.hasAvatar = reader.readBool();
          break;
        }
        case 12: {
          msg.lastUpdate = reader.readString();
          break;
        }
        case 13: {
          msg.penaltiesAmount = reader.readFloat();
          break;
        }
        case 14: {
          msg.penaltiesCount = reader.readInt32();
          break;
        }
        case 15: {
          msg.roninId = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const Player = {
  /**
   * Serializes Player to protobuf.
   */
  encode: function(msg) {
    return Player._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes Player from protobuf.
   */
  decode: function(bytes) {
    return Player._readMessage(
      Player.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes Player with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      tenhouId: "",
      hasAvatar: false,
      lastUpdate: "",
      roninId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeInt32(1, msg.id);
    }
    if (msg.title) {
      writer.writeString(2, msg.title);
    }
    if (msg.tenhouId) {
      writer.writeString(3, msg.tenhouId);
    }
    if (msg.hasAvatar) {
      writer.writeBool(4, msg.hasAvatar);
    }
    if (msg.lastUpdate) {
      writer.writeString(5, msg.lastUpdate);
    }
    if (msg.roninId) {
      writer.writeString(6, msg.roninId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readInt32();
          break;
        }
        case 2: {
          msg.title = reader.readString();
          break;
        }
        case 3: {
          msg.tenhouId = reader.readString();
          break;
        }
        case 4: {
          msg.hasAvatar = reader.readBool();
          break;
        }
        case 5: {
          msg.lastUpdate = reader.readString();
          break;
        }
        case 6: {
          msg.roninId = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const FinalResultOfSession = {
  /**
   * Serializes FinalResultOfSession to protobuf.
   */
  encode: function(msg) {
    return FinalResultOfSession._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes FinalResultOfSession from protobuf.
   */
  decode: function(bytes) {
    return FinalResultOfSession._readMessage(
      FinalResultOfSession.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes FinalResultOfSession with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerId: 0,
      score: 0,
      ratingDelta: 0,
      place: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.playerId) {
      writer.writeInt32(1, msg.playerId);
    }
    if (msg.score) {
      writer.writeInt32(2, msg.score);
    }
    if (msg.ratingDelta) {
      writer.writeFloat(3, msg.ratingDelta);
    }
    if (msg.place) {
      writer.writeInt32(4, msg.place);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.playerId = reader.readInt32();
          break;
        }
        case 2: {
          msg.score = reader.readInt32();
          break;
        }
        case 3: {
          msg.ratingDelta = reader.readFloat();
          break;
        }
        case 4: {
          msg.place = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const Penalty = {
  /**
   * Serializes Penalty to protobuf.
   */
  encode: function(msg) {
    return Penalty._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes Penalty from protobuf.
   */
  decode: function(bytes) {
    return Penalty._readMessage(
      Penalty.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes Penalty with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      who: 0,
      amount: 0,
      reason: void 0,
      assignedBy: 0,
      createdAt: "",
      isCancelled: false,
      cancellationReason: void 0,
      id: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.who) {
      writer.writeInt32(1, msg.who);
    }
    if (msg.amount) {
      writer.writeInt32(2, msg.amount);
    }
    if (msg.reason != void 0) {
      writer.writeString(3, msg.reason);
    }
    if (msg.assignedBy) {
      writer.writeInt32(4, msg.assignedBy);
    }
    if (msg.createdAt) {
      writer.writeString(5, msg.createdAt);
    }
    if (msg.isCancelled) {
      writer.writeBool(6, msg.isCancelled);
    }
    if (msg.cancellationReason != void 0) {
      writer.writeString(7, msg.cancellationReason);
    }
    if (msg.id) {
      writer.writeInt32(8, msg.id);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.who = reader.readInt32();
          break;
        }
        case 2: {
          msg.amount = reader.readInt32();
          break;
        }
        case 3: {
          msg.reason = reader.readString();
          break;
        }
        case 4: {
          msg.assignedBy = reader.readInt32();
          break;
        }
        case 5: {
          msg.createdAt = reader.readString();
          break;
        }
        case 6: {
          msg.isCancelled = reader.readBool();
          break;
        }
        case 7: {
          msg.cancellationReason = reader.readString();
          break;
        }
        case 8: {
          msg.id = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const RonResult = {
  /**
   * Serializes RonResult to protobuf.
   */
  encode: function(msg) {
    return RonResult._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes RonResult from protobuf.
   */
  decode: function(bytes) {
    return RonResult._readMessage(
      RonResult.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes RonResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      winnerId: 0,
      loserId: 0,
      paoPlayerId: 0,
      han: 0,
      fu: 0,
      yaku: [],
      riichiBets: [],
      dora: 0,
      uradora: 0,
      kandora: 0,
      kanuradora: 0,
      openHand: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.roundIndex) {
      writer.writeInt32(1, msg.roundIndex);
    }
    if (msg.honba) {
      writer.writeInt32(2, msg.honba);
    }
    if (msg.winnerId) {
      writer.writeInt32(3, msg.winnerId);
    }
    if (msg.loserId) {
      writer.writeInt32(4, msg.loserId);
    }
    if (msg.paoPlayerId) {
      writer.writeInt32(5, msg.paoPlayerId);
    }
    if (msg.han) {
      writer.writeInt32(6, msg.han);
    }
    if (msg.fu) {
      writer.writeInt32(7, msg.fu);
    }
    if (msg.yaku?.length) {
      writer.writePackedInt32(8, msg.yaku);
    }
    if (msg.riichiBets?.length) {
      writer.writePackedInt32(9, msg.riichiBets);
    }
    if (msg.dora) {
      writer.writeInt32(10, msg.dora);
    }
    if (msg.uradora) {
      writer.writeInt32(11, msg.uradora);
    }
    if (msg.kandora) {
      writer.writeInt32(12, msg.kandora);
    }
    if (msg.kanuradora) {
      writer.writeInt32(13, msg.kanuradora);
    }
    if (msg.openHand) {
      writer.writeBool(14, msg.openHand);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.roundIndex = reader.readInt32();
          break;
        }
        case 2: {
          msg.honba = reader.readInt32();
          break;
        }
        case 3: {
          msg.winnerId = reader.readInt32();
          break;
        }
        case 4: {
          msg.loserId = reader.readInt32();
          break;
        }
        case 5: {
          msg.paoPlayerId = reader.readInt32();
          break;
        }
        case 6: {
          msg.han = reader.readInt32();
          break;
        }
        case 7: {
          msg.fu = reader.readInt32();
          break;
        }
        case 8: {
          if (reader.isDelimited()) {
            msg.yaku.push(...reader.readPackedInt32());
          } else {
            msg.yaku.push(reader.readInt32());
          }
          break;
        }
        case 9: {
          if (reader.isDelimited()) {
            msg.riichiBets.push(...reader.readPackedInt32());
          } else {
            msg.riichiBets.push(reader.readInt32());
          }
          break;
        }
        case 10: {
          msg.dora = reader.readInt32();
          break;
        }
        case 11: {
          msg.uradora = reader.readInt32();
          break;
        }
        case 12: {
          msg.kandora = reader.readInt32();
          break;
        }
        case 13: {
          msg.kanuradora = reader.readInt32();
          break;
        }
        case 14: {
          msg.openHand = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const MultironWin = {
  /**
   * Serializes MultironWin to protobuf.
   */
  encode: function(msg) {
    return MultironWin._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes MultironWin from protobuf.
   */
  decode: function(bytes) {
    return MultironWin._readMessage(
      MultironWin.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes MultironWin with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      winnerId: 0,
      paoPlayerId: 0,
      han: 0,
      fu: 0,
      yaku: [],
      dora: 0,
      uradora: 0,
      kandora: 0,
      kanuradora: 0,
      openHand: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.winnerId) {
      writer.writeInt32(1, msg.winnerId);
    }
    if (msg.paoPlayerId) {
      writer.writeInt32(2, msg.paoPlayerId);
    }
    if (msg.han) {
      writer.writeInt32(3, msg.han);
    }
    if (msg.fu) {
      writer.writeInt32(4, msg.fu);
    }
    if (msg.yaku?.length) {
      writer.writePackedInt32(5, msg.yaku);
    }
    if (msg.dora) {
      writer.writeInt32(6, msg.dora);
    }
    if (msg.uradora) {
      writer.writeInt32(7, msg.uradora);
    }
    if (msg.kandora) {
      writer.writeInt32(8, msg.kandora);
    }
    if (msg.kanuradora) {
      writer.writeInt32(9, msg.kanuradora);
    }
    if (msg.openHand) {
      writer.writeBool(10, msg.openHand);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.winnerId = reader.readInt32();
          break;
        }
        case 2: {
          msg.paoPlayerId = reader.readInt32();
          break;
        }
        case 3: {
          msg.han = reader.readInt32();
          break;
        }
        case 4: {
          msg.fu = reader.readInt32();
          break;
        }
        case 5: {
          if (reader.isDelimited()) {
            msg.yaku.push(...reader.readPackedInt32());
          } else {
            msg.yaku.push(reader.readInt32());
          }
          break;
        }
        case 6: {
          msg.dora = reader.readInt32();
          break;
        }
        case 7: {
          msg.uradora = reader.readInt32();
          break;
        }
        case 8: {
          msg.kandora = reader.readInt32();
          break;
        }
        case 9: {
          msg.kanuradora = reader.readInt32();
          break;
        }
        case 10: {
          msg.openHand = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const MultironResult = {
  /**
   * Serializes MultironResult to protobuf.
   */
  encode: function(msg) {
    return MultironResult._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes MultironResult from protobuf.
   */
  decode: function(bytes) {
    return MultironResult._readMessage(
      MultironResult.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes MultironResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      loserId: 0,
      multiRon: 0,
      wins: [],
      riichiBets: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.roundIndex) {
      writer.writeInt32(1, msg.roundIndex);
    }
    if (msg.honba) {
      writer.writeInt32(2, msg.honba);
    }
    if (msg.loserId) {
      writer.writeInt32(3, msg.loserId);
    }
    if (msg.multiRon) {
      writer.writeInt32(4, msg.multiRon);
    }
    if (msg.wins?.length) {
      writer.writeRepeatedMessage(
        5,
        msg.wins,
        MultironWin._writeMessage
      );
    }
    if (msg.riichiBets?.length) {
      writer.writePackedInt32(6, msg.riichiBets);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.roundIndex = reader.readInt32();
          break;
        }
        case 2: {
          msg.honba = reader.readInt32();
          break;
        }
        case 3: {
          msg.loserId = reader.readInt32();
          break;
        }
        case 4: {
          msg.multiRon = reader.readInt32();
          break;
        }
        case 5: {
          const m = MultironWin.initialize();
          reader.readMessage(m, MultironWin._readMessage);
          msg.wins.push(m);
          break;
        }
        case 6: {
          if (reader.isDelimited()) {
            msg.riichiBets.push(...reader.readPackedInt32());
          } else {
            msg.riichiBets.push(reader.readInt32());
          }
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const TsumoResult = {
  /**
   * Serializes TsumoResult to protobuf.
   */
  encode: function(msg) {
    return TsumoResult._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes TsumoResult from protobuf.
   */
  decode: function(bytes) {
    return TsumoResult._readMessage(
      TsumoResult.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes TsumoResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      winnerId: 0,
      paoPlayerId: 0,
      han: 0,
      fu: 0,
      yaku: [],
      riichiBets: [],
      dora: 0,
      uradora: 0,
      kandora: 0,
      kanuradora: 0,
      openHand: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.roundIndex) {
      writer.writeInt32(1, msg.roundIndex);
    }
    if (msg.honba) {
      writer.writeInt32(2, msg.honba);
    }
    if (msg.winnerId) {
      writer.writeInt32(3, msg.winnerId);
    }
    if (msg.paoPlayerId) {
      writer.writeInt32(4, msg.paoPlayerId);
    }
    if (msg.han) {
      writer.writeInt32(5, msg.han);
    }
    if (msg.fu) {
      writer.writeInt32(6, msg.fu);
    }
    if (msg.yaku?.length) {
      writer.writePackedInt32(7, msg.yaku);
    }
    if (msg.riichiBets?.length) {
      writer.writePackedInt32(8, msg.riichiBets);
    }
    if (msg.dora) {
      writer.writeInt32(9, msg.dora);
    }
    if (msg.uradora) {
      writer.writeInt32(10, msg.uradora);
    }
    if (msg.kandora) {
      writer.writeInt32(11, msg.kandora);
    }
    if (msg.kanuradora) {
      writer.writeInt32(12, msg.kanuradora);
    }
    if (msg.openHand) {
      writer.writeBool(13, msg.openHand);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.roundIndex = reader.readInt32();
          break;
        }
        case 2: {
          msg.honba = reader.readInt32();
          break;
        }
        case 3: {
          msg.winnerId = reader.readInt32();
          break;
        }
        case 4: {
          msg.paoPlayerId = reader.readInt32();
          break;
        }
        case 5: {
          msg.han = reader.readInt32();
          break;
        }
        case 6: {
          msg.fu = reader.readInt32();
          break;
        }
        case 7: {
          if (reader.isDelimited()) {
            msg.yaku.push(...reader.readPackedInt32());
          } else {
            msg.yaku.push(reader.readInt32());
          }
          break;
        }
        case 8: {
          if (reader.isDelimited()) {
            msg.riichiBets.push(...reader.readPackedInt32());
          } else {
            msg.riichiBets.push(reader.readInt32());
          }
          break;
        }
        case 9: {
          msg.dora = reader.readInt32();
          break;
        }
        case 10: {
          msg.uradora = reader.readInt32();
          break;
        }
        case 11: {
          msg.kandora = reader.readInt32();
          break;
        }
        case 12: {
          msg.kanuradora = reader.readInt32();
          break;
        }
        case 13: {
          msg.openHand = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const DrawResult = {
  /**
   * Serializes DrawResult to protobuf.
   */
  encode: function(msg) {
    return DrawResult._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes DrawResult from protobuf.
   */
  decode: function(bytes) {
    return DrawResult._readMessage(
      DrawResult.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes DrawResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      riichiBets: [],
      tempai: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.roundIndex) {
      writer.writeInt32(1, msg.roundIndex);
    }
    if (msg.honba) {
      writer.writeInt32(2, msg.honba);
    }
    if (msg.riichiBets?.length) {
      writer.writePackedInt32(3, msg.riichiBets);
    }
    if (msg.tempai?.length) {
      writer.writePackedInt32(4, msg.tempai);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.roundIndex = reader.readInt32();
          break;
        }
        case 2: {
          msg.honba = reader.readInt32();
          break;
        }
        case 3: {
          if (reader.isDelimited()) {
            msg.riichiBets.push(...reader.readPackedInt32());
          } else {
            msg.riichiBets.push(reader.readInt32());
          }
          break;
        }
        case 4: {
          if (reader.isDelimited()) {
            msg.tempai.push(...reader.readPackedInt32());
          } else {
            msg.tempai.push(reader.readInt32());
          }
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AbortResult = {
  /**
   * Serializes AbortResult to protobuf.
   */
  encode: function(msg) {
    return AbortResult._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AbortResult from protobuf.
   */
  decode: function(bytes) {
    return AbortResult._readMessage(
      AbortResult.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AbortResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      riichiBets: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.roundIndex) {
      writer.writeInt32(1, msg.roundIndex);
    }
    if (msg.honba) {
      writer.writeInt32(2, msg.honba);
    }
    if (msg.riichiBets?.length) {
      writer.writePackedInt32(3, msg.riichiBets);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.roundIndex = reader.readInt32();
          break;
        }
        case 2: {
          msg.honba = reader.readInt32();
          break;
        }
        case 3: {
          if (reader.isDelimited()) {
            msg.riichiBets.push(...reader.readPackedInt32());
          } else {
            msg.riichiBets.push(reader.readInt32());
          }
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const ChomboResult = {
  /**
   * Serializes ChomboResult to protobuf.
   */
  encode: function(msg) {
    return ChomboResult._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes ChomboResult from protobuf.
   */
  decode: function(bytes) {
    return ChomboResult._readMessage(
      ChomboResult.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes ChomboResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      loserIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.roundIndex) {
      writer.writeInt32(1, msg.roundIndex);
    }
    if (msg.honba) {
      writer.writeInt32(2, msg.honba);
    }
    if (msg.loserIds?.length) {
      writer.writePackedInt32(4, msg.loserIds);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.roundIndex = reader.readInt32();
          break;
        }
        case 2: {
          msg.honba = reader.readInt32();
          break;
        }
        case 4: {
          if (reader.isDelimited()) {
            msg.loserIds.push(...reader.readPackedInt32());
          } else {
            msg.loserIds.push(reader.readInt32());
          }
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const NagashiResult = {
  /**
   * Serializes NagashiResult to protobuf.
   */
  encode: function(msg) {
    return NagashiResult._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes NagashiResult from protobuf.
   */
  decode: function(bytes) {
    return NagashiResult._readMessage(
      NagashiResult.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes NagashiResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      riichiBets: [],
      tempai: [],
      nagashi: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.roundIndex) {
      writer.writeInt32(1, msg.roundIndex);
    }
    if (msg.honba) {
      writer.writeInt32(2, msg.honba);
    }
    if (msg.riichiBets?.length) {
      writer.writePackedInt32(3, msg.riichiBets);
    }
    if (msg.tempai?.length) {
      writer.writePackedInt32(4, msg.tempai);
    }
    if (msg.nagashi?.length) {
      writer.writePackedInt32(5, msg.nagashi);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.roundIndex = reader.readInt32();
          break;
        }
        case 2: {
          msg.honba = reader.readInt32();
          break;
        }
        case 3: {
          if (reader.isDelimited()) {
            msg.riichiBets.push(...reader.readPackedInt32());
          } else {
            msg.riichiBets.push(reader.readInt32());
          }
          break;
        }
        case 4: {
          if (reader.isDelimited()) {
            msg.tempai.push(...reader.readPackedInt32());
          } else {
            msg.tempai.push(reader.readInt32());
          }
          break;
        }
        case 5: {
          if (reader.isDelimited()) {
            msg.nagashi.push(...reader.readPackedInt32());
          } else {
            msg.nagashi.push(reader.readInt32());
          }
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const Round = {
  /**
   * Serializes Round to protobuf.
   */
  encode: function(msg) {
    return Round._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes Round from protobuf.
   */
  decode: function(bytes) {
    return Round._readMessage(
      Round.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes Round with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ron: void 0,
      tsumo: void 0,
      multiron: void 0,
      draw: void 0,
      abort: void 0,
      chombo: void 0,
      nagashi: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ron != void 0) {
      writer.writeMessage(1, msg.ron, RonResult._writeMessage);
    }
    if (msg.tsumo != void 0) {
      writer.writeMessage(2, msg.tsumo, TsumoResult._writeMessage);
    }
    if (msg.multiron != void 0) {
      writer.writeMessage(3, msg.multiron, MultironResult._writeMessage);
    }
    if (msg.draw != void 0) {
      writer.writeMessage(4, msg.draw, DrawResult._writeMessage);
    }
    if (msg.abort != void 0) {
      writer.writeMessage(5, msg.abort, AbortResult._writeMessage);
    }
    if (msg.chombo != void 0) {
      writer.writeMessage(6, msg.chombo, ChomboResult._writeMessage);
    }
    if (msg.nagashi != void 0) {
      writer.writeMessage(7, msg.nagashi, NagashiResult._writeMessage);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.ron = RonResult.initialize();
          reader.readMessage(msg.ron, RonResult._readMessage);
          break;
        }
        case 2: {
          msg.tsumo = TsumoResult.initialize();
          reader.readMessage(msg.tsumo, TsumoResult._readMessage);
          break;
        }
        case 3: {
          msg.multiron = MultironResult.initialize();
          reader.readMessage(msg.multiron, MultironResult._readMessage);
          break;
        }
        case 4: {
          msg.draw = DrawResult.initialize();
          reader.readMessage(msg.draw, DrawResult._readMessage);
          break;
        }
        case 5: {
          msg.abort = AbortResult.initialize();
          reader.readMessage(msg.abort, AbortResult._readMessage);
          break;
        }
        case 6: {
          msg.chombo = ChomboResult.initialize();
          reader.readMessage(msg.chombo, ChomboResult._readMessage);
          break;
        }
        case 7: {
          msg.nagashi = NagashiResult.initialize();
          reader.readMessage(msg.nagashi, NagashiResult._readMessage);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const GameResult = {
  /**
   * Serializes GameResult to protobuf.
   */
  encode: function(msg) {
    return GameResult._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes GameResult from protobuf.
   */
  decode: function(bytes) {
    return GameResult._readMessage(
      GameResult.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes GameResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      sessionHash: "",
      date: void 0,
      replayLink: "",
      finalResults: [],
      rounds: [],
      players: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.sessionHash) {
      writer.writeString(1, msg.sessionHash);
    }
    if (msg.date != void 0) {
      writer.writeString(2, msg.date);
    }
    if (msg.replayLink) {
      writer.writeString(3, msg.replayLink);
    }
    if (msg.finalResults?.length) {
      writer.writeRepeatedMessage(
        5,
        msg.finalResults,
        FinalResultOfSession._writeMessage
      );
    }
    if (msg.rounds?.length) {
      writer.writeRepeatedMessage(7, msg.rounds, Round._writeMessage);
    }
    if (msg.players?.length) {
      writer.writeRepeatedMessage(
        8,
        msg.players,
        PersonEx._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.sessionHash = reader.readString();
          break;
        }
        case 2: {
          msg.date = reader.readString();
          break;
        }
        case 3: {
          msg.replayLink = reader.readString();
          break;
        }
        case 5: {
          const m = FinalResultOfSession.initialize();
          reader.readMessage(m, FinalResultOfSession._readMessage);
          msg.finalResults.push(m);
          break;
        }
        case 7: {
          const m = Round.initialize();
          reader.readMessage(m, Round._readMessage);
          msg.rounds.push(m);
          break;
        }
        case 8: {
          const m = PersonEx.initialize();
          reader.readMessage(m, PersonEx._readMessage);
          msg.players.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PlayerPlaceInSeries = {
  /**
   * Serializes PlayerPlaceInSeries to protobuf.
   */
  encode: function(msg) {
    return PlayerPlaceInSeries._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PlayerPlaceInSeries from protobuf.
   */
  decode: function(bytes) {
    return PlayerPlaceInSeries._readMessage(
      PlayerPlaceInSeries.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PlayerPlaceInSeries with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      sessionHash: "",
      place: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.sessionHash) {
      writer.writeString(1, msg.sessionHash);
    }
    if (msg.place) {
      writer.writeInt32(2, msg.place);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.sessionHash = reader.readString();
          break;
        }
        case 2: {
          msg.place = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const SeriesResult = {
  /**
   * Serializes SeriesResult to protobuf.
   */
  encode: function(msg) {
    return SeriesResult._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes SeriesResult from protobuf.
   */
  decode: function(bytes) {
    return SeriesResult._readMessage(
      SeriesResult.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes SeriesResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      player: Player.initialize(),
      bestSeries: [],
      bestSeriesScores: 0,
      bestSeriesPlaces: 0,
      bestSeriesAvgPlace: "",
      currentSeries: [],
      currentSeriesScores: 0,
      currentSeriesPlaces: 0,
      currentSeriesAvgPlace: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.player) {
      writer.writeMessage(1, msg.player, Player._writeMessage);
    }
    if (msg.bestSeries?.length) {
      writer.writeRepeatedMessage(
        2,
        msg.bestSeries,
        PlayerPlaceInSeries._writeMessage
      );
    }
    if (msg.bestSeriesScores) {
      writer.writeFloat(3, msg.bestSeriesScores);
    }
    if (msg.bestSeriesPlaces) {
      writer.writeInt32(4, msg.bestSeriesPlaces);
    }
    if (msg.bestSeriesAvgPlace) {
      writer.writeString(5, msg.bestSeriesAvgPlace);
    }
    if (msg.currentSeries?.length) {
      writer.writeRepeatedMessage(
        6,
        msg.currentSeries,
        PlayerPlaceInSeries._writeMessage
      );
    }
    if (msg.currentSeriesScores) {
      writer.writeFloat(7, msg.currentSeriesScores);
    }
    if (msg.currentSeriesPlaces) {
      writer.writeInt32(8, msg.currentSeriesPlaces);
    }
    if (msg.currentSeriesAvgPlace) {
      writer.writeString(9, msg.currentSeriesAvgPlace);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          reader.readMessage(msg.player, Player._readMessage);
          break;
        }
        case 2: {
          const m = PlayerPlaceInSeries.initialize();
          reader.readMessage(m, PlayerPlaceInSeries._readMessage);
          msg.bestSeries.push(m);
          break;
        }
        case 3: {
          msg.bestSeriesScores = reader.readFloat();
          break;
        }
        case 4: {
          msg.bestSeriesPlaces = reader.readInt32();
          break;
        }
        case 5: {
          msg.bestSeriesAvgPlace = reader.readString();
          break;
        }
        case 6: {
          const m = PlayerPlaceInSeries.initialize();
          reader.readMessage(m, PlayerPlaceInSeries._readMessage);
          msg.currentSeries.push(m);
          break;
        }
        case 7: {
          msg.currentSeriesScores = reader.readFloat();
          break;
        }
        case 8: {
          msg.currentSeriesPlaces = reader.readInt32();
          break;
        }
        case 9: {
          msg.currentSeriesAvgPlace = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const ReplacementPlayer = {
  /**
   * Serializes ReplacementPlayer to protobuf.
   */
  encode: function(msg) {
    return ReplacementPlayer._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes ReplacementPlayer from protobuf.
   */
  decode: function(bytes) {
    return ReplacementPlayer._readMessage(
      ReplacementPlayer.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes ReplacementPlayer with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      hasAvatar: false,
      lastUpdate: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeInt32(1, msg.id);
    }
    if (msg.title) {
      writer.writeString(2, msg.title);
    }
    if (msg.hasAvatar) {
      writer.writeBool(3, msg.hasAvatar);
    }
    if (msg.lastUpdate) {
      writer.writeString(4, msg.lastUpdate);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readInt32();
          break;
        }
        case 2: {
          msg.title = reader.readString();
          break;
        }
        case 3: {
          msg.hasAvatar = reader.readBool();
          break;
        }
        case 4: {
          msg.lastUpdate = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PlayerInSession = {
  /**
   * Serializes PlayerInSession to protobuf.
   */
  encode: function(msg) {
    return PlayerInSession._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PlayerInSession from protobuf.
   */
  decode: function(bytes) {
    return PlayerInSession._readMessage(
      PlayerInSession.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PlayerInSession with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      score: 0,
      replacedBy: void 0,
      ratingDelta: 0,
      hasAvatar: false,
      lastUpdate: "",
      yakitori: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeInt32(1, msg.id);
    }
    if (msg.title) {
      writer.writeString(2, msg.title);
    }
    if (msg.score) {
      writer.writeInt32(3, msg.score);
    }
    if (msg.replacedBy != void 0) {
      writer.writeMessage(4, msg.replacedBy, ReplacementPlayer._writeMessage);
    }
    if (msg.ratingDelta) {
      writer.writeFloat(5, msg.ratingDelta);
    }
    if (msg.hasAvatar) {
      writer.writeBool(6, msg.hasAvatar);
    }
    if (msg.lastUpdate) {
      writer.writeString(7, msg.lastUpdate);
    }
    if (msg.yakitori) {
      writer.writeBool(8, msg.yakitori);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readInt32();
          break;
        }
        case 2: {
          msg.title = reader.readString();
          break;
        }
        case 3: {
          msg.score = reader.readInt32();
          break;
        }
        case 4: {
          msg.replacedBy = ReplacementPlayer.initialize();
          reader.readMessage(msg.replacedBy, ReplacementPlayer._readMessage);
          break;
        }
        case 5: {
          msg.ratingDelta = reader.readFloat();
          break;
        }
        case 6: {
          msg.hasAvatar = reader.readBool();
          break;
        }
        case 7: {
          msg.lastUpdate = reader.readString();
          break;
        }
        case 8: {
          msg.yakitori = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const RegisteredPlayer = {
  /**
   * Serializes RegisteredPlayer to protobuf.
   */
  encode: function(msg) {
    return RegisteredPlayer._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes RegisteredPlayer from protobuf.
   */
  decode: function(bytes) {
    return RegisteredPlayer._readMessage(
      RegisteredPlayer.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes RegisteredPlayer with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      localId: void 0,
      teamName: void 0,
      tenhouId: void 0,
      ignoreSeating: false,
      replacedBy: void 0,
      hasAvatar: false,
      lastUpdate: "",
      majsoulId: void 0,
      majsoulNickname: void 0,
      roninId: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeInt32(1, msg.id);
    }
    if (msg.title) {
      writer.writeString(2, msg.title);
    }
    if (msg.localId != void 0) {
      writer.writeInt32(3, msg.localId);
    }
    if (msg.teamName != void 0) {
      writer.writeString(4, msg.teamName);
    }
    if (msg.tenhouId != void 0) {
      writer.writeString(5, msg.tenhouId);
    }
    if (msg.ignoreSeating) {
      writer.writeBool(6, msg.ignoreSeating);
    }
    if (msg.replacedBy != void 0) {
      writer.writeMessage(7, msg.replacedBy, ReplacementPlayer._writeMessage);
    }
    if (msg.hasAvatar) {
      writer.writeBool(8, msg.hasAvatar);
    }
    if (msg.lastUpdate) {
      writer.writeString(9, msg.lastUpdate);
    }
    if (msg.majsoulId != void 0) {
      writer.writeInt32(10, msg.majsoulId);
    }
    if (msg.majsoulNickname != void 0) {
      writer.writeString(11, msg.majsoulNickname);
    }
    if (msg.roninId != void 0) {
      writer.writeString(12, msg.roninId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readInt32();
          break;
        }
        case 2: {
          msg.title = reader.readString();
          break;
        }
        case 3: {
          msg.localId = reader.readInt32();
          break;
        }
        case 4: {
          msg.teamName = reader.readString();
          break;
        }
        case 5: {
          msg.tenhouId = reader.readString();
          break;
        }
        case 6: {
          msg.ignoreSeating = reader.readBool();
          break;
        }
        case 7: {
          msg.replacedBy = ReplacementPlayer.initialize();
          reader.readMessage(msg.replacedBy, ReplacementPlayer._readMessage);
          break;
        }
        case 8: {
          msg.hasAvatar = reader.readBool();
          break;
        }
        case 9: {
          msg.lastUpdate = reader.readString();
          break;
        }
        case 10: {
          msg.majsoulId = reader.readInt32();
          break;
        }
        case 11: {
          msg.majsoulNickname = reader.readString();
          break;
        }
        case 12: {
          msg.roninId = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const SessionHistoryResult = {
  /**
   * Serializes SessionHistoryResult to protobuf.
   */
  encode: function(msg) {
    return SessionHistoryResult._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes SessionHistoryResult from protobuf.
   */
  decode: function(bytes) {
    return SessionHistoryResult._readMessage(
      SessionHistoryResult.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes SessionHistoryResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      sessionHash: "",
      eventId: 0,
      playerId: 0,
      score: 0,
      ratingDelta: 0,
      place: 0,
      title: "",
      hasAvatar: false,
      lastUpdate: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.sessionHash) {
      writer.writeString(1, msg.sessionHash);
    }
    if (msg.eventId) {
      writer.writeInt32(2, msg.eventId);
    }
    if (msg.playerId) {
      writer.writeInt32(3, msg.playerId);
    }
    if (msg.score) {
      writer.writeInt32(4, msg.score);
    }
    if (msg.ratingDelta) {
      writer.writeFloat(5, msg.ratingDelta);
    }
    if (msg.place) {
      writer.writeInt32(6, msg.place);
    }
    if (msg.title) {
      writer.writeString(7, msg.title);
    }
    if (msg.hasAvatar) {
      writer.writeBool(8, msg.hasAvatar);
    }
    if (msg.lastUpdate) {
      writer.writeString(9, msg.lastUpdate);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.sessionHash = reader.readString();
          break;
        }
        case 2: {
          msg.eventId = reader.readInt32();
          break;
        }
        case 3: {
          msg.playerId = reader.readInt32();
          break;
        }
        case 4: {
          msg.score = reader.readInt32();
          break;
        }
        case 5: {
          msg.ratingDelta = reader.readFloat();
          break;
        }
        case 6: {
          msg.place = reader.readInt32();
          break;
        }
        case 7: {
          msg.title = reader.readString();
          break;
        }
        case 8: {
          msg.hasAvatar = reader.readBool();
          break;
        }
        case 9: {
          msg.lastUpdate = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const SessionHistoryResultTable = {
  /**
   * Serializes SessionHistoryResultTable to protobuf.
   */
  encode: function(msg) {
    return SessionHistoryResultTable._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes SessionHistoryResultTable from protobuf.
   */
  decode: function(bytes) {
    return SessionHistoryResultTable._readMessage(
      SessionHistoryResultTable.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes SessionHistoryResultTable with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      tables: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.tables?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.tables,
        SessionHistoryResult._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = SessionHistoryResult.initialize();
          reader.readMessage(m, SessionHistoryResult._readMessage);
          msg.tables.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PlacesSummaryItem = {
  /**
   * Serializes PlacesSummaryItem to protobuf.
   */
  encode: function(msg) {
    return PlacesSummaryItem._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PlacesSummaryItem from protobuf.
   */
  decode: function(bytes) {
    return PlacesSummaryItem._readMessage(
      PlacesSummaryItem.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PlacesSummaryItem with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      place: 0,
      count: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.place) {
      writer.writeInt32(1, msg.place);
    }
    if (msg.count) {
      writer.writeInt32(2, msg.count);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.place = reader.readInt32();
          break;
        }
        case 2: {
          msg.count = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PlayerWinSummary = {
  /**
   * Serializes PlayerWinSummary to protobuf.
   */
  encode: function(msg) {
    return PlayerWinSummary._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PlayerWinSummary from protobuf.
   */
  decode: function(bytes) {
    return PlayerWinSummary._readMessage(
      PlayerWinSummary.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PlayerWinSummary with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ron: 0,
      tsumo: 0,
      chombo: 0,
      feed: 0,
      tsumofeed: 0,
      winsWithOpen: 0,
      winsWithRiichi: 0,
      winsWithDama: 0,
      unforcedFeedToOpen: 0,
      unforcedFeedToRiichi: 0,
      unforcedFeedToDama: 0,
      draw: 0,
      drawTempai: 0,
      pointsWon: 0,
      pointsLostRon: 0,
      pointsLostTsumo: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ron) {
      writer.writeInt32(1, msg.ron);
    }
    if (msg.tsumo) {
      writer.writeInt32(2, msg.tsumo);
    }
    if (msg.chombo) {
      writer.writeInt32(3, msg.chombo);
    }
    if (msg.feed) {
      writer.writeInt32(4, msg.feed);
    }
    if (msg.tsumofeed) {
      writer.writeInt32(5, msg.tsumofeed);
    }
    if (msg.winsWithOpen) {
      writer.writeInt32(6, msg.winsWithOpen);
    }
    if (msg.winsWithRiichi) {
      writer.writeInt32(7, msg.winsWithRiichi);
    }
    if (msg.winsWithDama) {
      writer.writeInt32(8, msg.winsWithDama);
    }
    if (msg.unforcedFeedToOpen) {
      writer.writeInt32(9, msg.unforcedFeedToOpen);
    }
    if (msg.unforcedFeedToRiichi) {
      writer.writeInt32(10, msg.unforcedFeedToRiichi);
    }
    if (msg.unforcedFeedToDama) {
      writer.writeInt32(11, msg.unforcedFeedToDama);
    }
    if (msg.draw) {
      writer.writeInt32(12, msg.draw);
    }
    if (msg.drawTempai) {
      writer.writeInt32(13, msg.drawTempai);
    }
    if (msg.pointsWon) {
      writer.writeInt32(14, msg.pointsWon);
    }
    if (msg.pointsLostRon) {
      writer.writeInt32(15, msg.pointsLostRon);
    }
    if (msg.pointsLostTsumo) {
      writer.writeInt32(16, msg.pointsLostTsumo);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.ron = reader.readInt32();
          break;
        }
        case 2: {
          msg.tsumo = reader.readInt32();
          break;
        }
        case 3: {
          msg.chombo = reader.readInt32();
          break;
        }
        case 4: {
          msg.feed = reader.readInt32();
          break;
        }
        case 5: {
          msg.tsumofeed = reader.readInt32();
          break;
        }
        case 6: {
          msg.winsWithOpen = reader.readInt32();
          break;
        }
        case 7: {
          msg.winsWithRiichi = reader.readInt32();
          break;
        }
        case 8: {
          msg.winsWithDama = reader.readInt32();
          break;
        }
        case 9: {
          msg.unforcedFeedToOpen = reader.readInt32();
          break;
        }
        case 10: {
          msg.unforcedFeedToRiichi = reader.readInt32();
          break;
        }
        case 11: {
          msg.unforcedFeedToDama = reader.readInt32();
          break;
        }
        case 12: {
          msg.draw = reader.readInt32();
          break;
        }
        case 13: {
          msg.drawTempai = reader.readInt32();
          break;
        }
        case 14: {
          msg.pointsWon = reader.readInt32();
          break;
        }
        case 15: {
          msg.pointsLostRon = reader.readInt32();
          break;
        }
        case 16: {
          msg.pointsLostTsumo = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const HandValueStat = {
  /**
   * Serializes HandValueStat to protobuf.
   */
  encode: function(msg) {
    return HandValueStat._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes HandValueStat from protobuf.
   */
  decode: function(bytes) {
    return HandValueStat._readMessage(
      HandValueStat.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes HandValueStat with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      hanCount: 0,
      count: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.hanCount) {
      writer.writeInt32(1, msg.hanCount);
    }
    if (msg.count) {
      writer.writeInt32(2, msg.count);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.hanCount = reader.readInt32();
          break;
        }
        case 2: {
          msg.count = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const YakuStat = {
  /**
   * Serializes YakuStat to protobuf.
   */
  encode: function(msg) {
    return YakuStat._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes YakuStat from protobuf.
   */
  decode: function(bytes) {
    return YakuStat._readMessage(
      YakuStat.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes YakuStat with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      yakuId: 0,
      count: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.yakuId) {
      writer.writeInt32(1, msg.yakuId);
    }
    if (msg.count) {
      writer.writeInt32(2, msg.count);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.yakuId = reader.readInt32();
          break;
        }
        case 2: {
          msg.count = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const RiichiSummary = {
  /**
   * Serializes RiichiSummary to protobuf.
   */
  encode: function(msg) {
    return RiichiSummary._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes RiichiSummary from protobuf.
   */
  decode: function(bytes) {
    return RiichiSummary._readMessage(
      RiichiSummary.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes RiichiSummary with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      riichiWon: 0,
      riichiLost: 0,
      feedUnderRiichi: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.riichiWon) {
      writer.writeInt32(1, msg.riichiWon);
    }
    if (msg.riichiLost) {
      writer.writeInt32(2, msg.riichiLost);
    }
    if (msg.feedUnderRiichi) {
      writer.writeInt32(3, msg.feedUnderRiichi);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.riichiWon = reader.readInt32();
          break;
        }
        case 2: {
          msg.riichiLost = reader.readInt32();
          break;
        }
        case 3: {
          msg.feedUnderRiichi = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const DoraSummary = {
  /**
   * Serializes DoraSummary to protobuf.
   */
  encode: function(msg) {
    return DoraSummary._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes DoraSummary from protobuf.
   */
  decode: function(bytes) {
    return DoraSummary._readMessage(
      DoraSummary.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes DoraSummary with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      count: 0,
      average: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.count) {
      writer.writeInt32(1, msg.count);
    }
    if (msg.average) {
      writer.writeFloat(2, msg.average);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.count = reader.readInt32();
          break;
        }
        case 2: {
          msg.average = reader.readFloat();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const IntermediateResultOfSession = {
  /**
   * Serializes IntermediateResultOfSession to protobuf.
   */
  encode: function(msg) {
    return IntermediateResultOfSession._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes IntermediateResultOfSession from protobuf.
   */
  decode: function(bytes) {
    return IntermediateResultOfSession._readMessage(
      IntermediateResultOfSession.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes IntermediateResultOfSession with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerId: 0,
      score: 0,
      chomboCount: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.playerId) {
      writer.writeInt32(1, msg.playerId);
    }
    if (msg.score) {
      writer.writeInt32(2, msg.score);
    }
    if (msg.chomboCount) {
      writer.writeInt32(4, msg.chomboCount);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.playerId = reader.readInt32();
          break;
        }
        case 2: {
          msg.score = reader.readInt32();
          break;
        }
        case 4: {
          msg.chomboCount = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PaymentLogItem = {
  /**
   * Serializes PaymentLogItem to protobuf.
   */
  encode: function(msg) {
    return PaymentLogItem._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PaymentLogItem from protobuf.
   */
  decode: function(bytes) {
    return PaymentLogItem._readMessage(
      PaymentLogItem.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PaymentLogItem with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      from: void 0,
      to: void 0,
      amount: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.from != void 0) {
      writer.writeInt32(1, msg.from);
    }
    if (msg.to != void 0) {
      writer.writeInt32(2, msg.to);
    }
    if (msg.amount) {
      writer.writeInt32(3, msg.amount);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.from = reader.readInt32();
          break;
        }
        case 2: {
          msg.to = reader.readInt32();
          break;
        }
        case 3: {
          msg.amount = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PaymentLog = {
  /**
   * Serializes PaymentLog to protobuf.
   */
  encode: function(msg) {
    return PaymentLog._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PaymentLog from protobuf.
   */
  decode: function(bytes) {
    return PaymentLog._readMessage(
      PaymentLog.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PaymentLog with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      direct: [],
      riichi: [],
      honba: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.direct?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.direct,
        PaymentLogItem._writeMessage
      );
    }
    if (msg.riichi?.length) {
      writer.writeRepeatedMessage(
        2,
        msg.riichi,
        PaymentLogItem._writeMessage
      );
    }
    if (msg.honba?.length) {
      writer.writeRepeatedMessage(
        3,
        msg.honba,
        PaymentLogItem._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = PaymentLogItem.initialize();
          reader.readMessage(m, PaymentLogItem._readMessage);
          msg.direct.push(m);
          break;
        }
        case 2: {
          const m = PaymentLogItem.initialize();
          reader.readMessage(m, PaymentLogItem._readMessage);
          msg.riichi.push(m);
          break;
        }
        case 3: {
          const m = PaymentLogItem.initialize();
          reader.readMessage(m, PaymentLogItem._readMessage);
          msg.honba.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const RoundState = {
  /**
   * Serializes RoundState to protobuf.
   */
  encode: function(msg) {
    return RoundState._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes RoundState from protobuf.
   */
  decode: function(bytes) {
    return RoundState._readMessage(
      RoundState.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes RoundState with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      sessionHash: "",
      dealer: 0,
      roundIndex: 0,
      riichi: 0,
      honba: 0,
      riichiIds: [],
      scores: [],
      scoresDelta: [],
      payments: PaymentLog.initialize(),
      round: Round.initialize(),
      outcome: RoundOutcome._fromInt(0),
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.sessionHash) {
      writer.writeString(1, msg.sessionHash);
    }
    if (msg.dealer) {
      writer.writeInt32(2, msg.dealer);
    }
    if (msg.roundIndex) {
      writer.writeInt32(3, msg.roundIndex);
    }
    if (msg.riichi) {
      writer.writeInt32(4, msg.riichi);
    }
    if (msg.honba) {
      writer.writeInt32(5, msg.honba);
    }
    if (msg.riichiIds?.length) {
      writer.writePackedInt32(6, msg.riichiIds);
    }
    if (msg.scores?.length) {
      writer.writeRepeatedMessage(
        7,
        msg.scores,
        IntermediateResultOfSession._writeMessage
      );
    }
    if (msg.scoresDelta?.length) {
      writer.writeRepeatedMessage(
        8,
        msg.scoresDelta,
        IntermediateResultOfSession._writeMessage
      );
    }
    if (msg.payments) {
      writer.writeMessage(9, msg.payments, PaymentLog._writeMessage);
    }
    if (msg.round) {
      writer.writeMessage(10, msg.round, Round._writeMessage);
    }
    if (msg.outcome && RoundOutcome._toInt(msg.outcome)) {
      writer.writeEnum(11, RoundOutcome._toInt(msg.outcome));
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.sessionHash = reader.readString();
          break;
        }
        case 2: {
          msg.dealer = reader.readInt32();
          break;
        }
        case 3: {
          msg.roundIndex = reader.readInt32();
          break;
        }
        case 4: {
          msg.riichi = reader.readInt32();
          break;
        }
        case 5: {
          msg.honba = reader.readInt32();
          break;
        }
        case 6: {
          if (reader.isDelimited()) {
            msg.riichiIds.push(...reader.readPackedInt32());
          } else {
            msg.riichiIds.push(reader.readInt32());
          }
          break;
        }
        case 7: {
          const m = IntermediateResultOfSession.initialize();
          reader.readMessage(m, IntermediateResultOfSession._readMessage);
          msg.scores.push(m);
          break;
        }
        case 8: {
          const m = IntermediateResultOfSession.initialize();
          reader.readMessage(m, IntermediateResultOfSession._readMessage);
          msg.scoresDelta.push(m);
          break;
        }
        case 9: {
          reader.readMessage(msg.payments, PaymentLog._readMessage);
          break;
        }
        case 10: {
          reader.readMessage(msg.round, Round._readMessage);
          break;
        }
        case 11: {
          msg.outcome = RoundOutcome._fromInt(reader.readEnum());
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const EventData = {
  /**
   * Serializes EventData to protobuf.
   */
  encode: function(msg) {
    return EventData._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes EventData from protobuf.
   */
  decode: function(bytes) {
    return EventData._readMessage(
      EventData.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes EventData with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      type: void 0,
      title: "",
      description: "",
      duration: 0,
      timezone: "",
      lobbyId: 0,
      seriesLength: 0,
      minGames: 0,
      isTeam: false,
      isPrescripted: false,
      rulesetConfig: RulesetConfig.initialize(),
      isListed: false,
      isRatingShown: false,
      achievementsShown: false,
      allowViewOtherTables: false,
      platformId: PlatformType._fromInt(0),
      allowManualAddReplay: false,
      windShuffleMode: void 0,
      requestId: void 0,
      spectatorDelaySeconds: void 0,
      freeParticipation: void 0,
      tournamentPrizes: void 0,
      allowPlayerAppend: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.type != void 0) {
      writer.writeEnum(1, EventType._toInt(msg.type));
    }
    if (msg.title) {
      writer.writeString(2, msg.title);
    }
    if (msg.description) {
      writer.writeString(3, msg.description);
    }
    if (msg.duration) {
      writer.writeInt32(4, msg.duration);
    }
    if (msg.timezone) {
      writer.writeString(6, msg.timezone);
    }
    if (msg.lobbyId) {
      writer.writeInt32(7, msg.lobbyId);
    }
    if (msg.seriesLength) {
      writer.writeInt32(8, msg.seriesLength);
    }
    if (msg.minGames) {
      writer.writeInt32(9, msg.minGames);
    }
    if (msg.isTeam) {
      writer.writeBool(10, msg.isTeam);
    }
    if (msg.isPrescripted) {
      writer.writeBool(11, msg.isPrescripted);
    }
    if (msg.rulesetConfig) {
      writer.writeMessage(14, msg.rulesetConfig, RulesetConfig._writeMessage);
    }
    if (msg.isListed) {
      writer.writeBool(15, msg.isListed);
    }
    if (msg.isRatingShown) {
      writer.writeBool(16, msg.isRatingShown);
    }
    if (msg.achievementsShown) {
      writer.writeBool(17, msg.achievementsShown);
    }
    if (msg.allowViewOtherTables) {
      writer.writeBool(18, msg.allowViewOtherTables);
    }
    if (msg.platformId && PlatformType._toInt(msg.platformId)) {
      writer.writeEnum(19, PlatformType._toInt(msg.platformId));
    }
    if (msg.allowManualAddReplay) {
      writer.writeBool(20, msg.allowManualAddReplay);
    }
    if (msg.windShuffleMode != void 0) {
      writer.writeEnum(21, WindShuffleMode._toInt(msg.windShuffleMode));
    }
    if (msg.requestId != void 0) {
      writer.writeString(22, msg.requestId);
    }
    if (msg.spectatorDelaySeconds != void 0) {
      writer.writeInt32(23, msg.spectatorDelaySeconds);
    }
    if (msg.freeParticipation != void 0) {
      writer.writeBool(24, msg.freeParticipation);
    }
    if (msg.tournamentPrizes != void 0) {
      writer.writeMessage(
        25,
        msg.tournamentPrizes,
        TournamentPrizes._writeMessage
      );
    }
    if (msg.allowPlayerAppend != void 0) {
      writer.writeBool(26, msg.allowPlayerAppend);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.type = EventType._fromInt(reader.readEnum());
          break;
        }
        case 2: {
          msg.title = reader.readString();
          break;
        }
        case 3: {
          msg.description = reader.readString();
          break;
        }
        case 4: {
          msg.duration = reader.readInt32();
          break;
        }
        case 6: {
          msg.timezone = reader.readString();
          break;
        }
        case 7: {
          msg.lobbyId = reader.readInt32();
          break;
        }
        case 8: {
          msg.seriesLength = reader.readInt32();
          break;
        }
        case 9: {
          msg.minGames = reader.readInt32();
          break;
        }
        case 10: {
          msg.isTeam = reader.readBool();
          break;
        }
        case 11: {
          msg.isPrescripted = reader.readBool();
          break;
        }
        case 14: {
          reader.readMessage(msg.rulesetConfig, RulesetConfig._readMessage);
          break;
        }
        case 15: {
          msg.isListed = reader.readBool();
          break;
        }
        case 16: {
          msg.isRatingShown = reader.readBool();
          break;
        }
        case 17: {
          msg.achievementsShown = reader.readBool();
          break;
        }
        case 18: {
          msg.allowViewOtherTables = reader.readBool();
          break;
        }
        case 19: {
          msg.platformId = PlatformType._fromInt(reader.readEnum());
          break;
        }
        case 20: {
          msg.allowManualAddReplay = reader.readBool();
          break;
        }
        case 21: {
          msg.windShuffleMode = WindShuffleMode._fromInt(reader.readEnum());
          break;
        }
        case 22: {
          msg.requestId = reader.readString();
          break;
        }
        case 23: {
          msg.spectatorDelaySeconds = reader.readInt32();
          break;
        }
        case 24: {
          msg.freeParticipation = reader.readBool();
          break;
        }
        case 25: {
          msg.tournamentPrizes = TournamentPrizes.initialize();
          reader.readMessage(
            msg.tournamentPrizes,
            TournamentPrizes._readMessage
          );
          break;
        }
        case 26: {
          msg.allowPlayerAppend = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const TournamentPrize = {
  /**
   * Serializes TournamentPrize to protobuf.
   */
  encode: function(msg) {
    return TournamentPrize._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes TournamentPrize from protobuf.
   */
  decode: function(bytes) {
    return TournamentPrize._readMessage(
      TournamentPrize.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes TournamentPrize with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      coins: 0,
      gems: 0,
      silverTickets: 0,
      goldTickets: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.coins) {
      writer.writeUint32(1, msg.coins);
    }
    if (msg.gems) {
      writer.writeUint32(2, msg.gems);
    }
    if (msg.silverTickets) {
      writer.writeUint32(3, msg.silverTickets);
    }
    if (msg.goldTickets) {
      writer.writeUint32(4, msg.goldTickets);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.coins = reader.readUint32();
          break;
        }
        case 2: {
          msg.gems = reader.readUint32();
          break;
        }
        case 3: {
          msg.silverTickets = reader.readUint32();
          break;
        }
        case 4: {
          msg.goldTickets = reader.readUint32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const TournamentPrizes = {
  /**
   * Serializes TournamentPrizes to protobuf.
   */
  encode: function(msg) {
    return TournamentPrizes._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes TournamentPrizes from protobuf.
   */
  decode: function(bytes) {
    return TournamentPrizes._readMessage(
      TournamentPrizes.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes TournamentPrizes with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      places: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.places?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.places,
        TournamentPrize._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = TournamentPrize.initialize();
          reader.readMessage(m, TournamentPrize._readMessage);
          msg.places.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const TableState = {
  /**
   * Serializes TableState to protobuf.
   */
  encode: function(msg) {
    return TableState._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes TableState from protobuf.
   */
  decode: function(bytes) {
    return TableState._readMessage(
      TableState.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes TableState with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      status: SessionStatus._fromInt(0),
      mayDefinalize: false,
      sessionHash: "",
      tableIndex: void 0,
      lastRound: void 0,
      currentRoundIndex: 0,
      scores: [],
      players: [],
      extraTime: void 0,
      currentHonbaCount: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.status && SessionStatus._toInt(msg.status)) {
      writer.writeEnum(1, SessionStatus._toInt(msg.status));
    }
    if (msg.mayDefinalize) {
      writer.writeBool(2, msg.mayDefinalize);
    }
    if (msg.sessionHash) {
      writer.writeString(3, msg.sessionHash);
    }
    if (msg.tableIndex != void 0) {
      writer.writeInt32(5, msg.tableIndex);
    }
    if (msg.lastRound != void 0) {
      writer.writeMessage(6, msg.lastRound, Round._writeMessage);
    }
    if (msg.currentRoundIndex) {
      writer.writeInt32(7, msg.currentRoundIndex);
    }
    if (msg.scores?.length) {
      writer.writeRepeatedMessage(
        8,
        msg.scores,
        IntermediateResultOfSession._writeMessage
      );
    }
    if (msg.players?.length) {
      writer.writeRepeatedMessage(
        9,
        msg.players,
        RegisteredPlayer._writeMessage
      );
    }
    if (msg.extraTime != void 0) {
      writer.writeInt32(10, msg.extraTime);
    }
    if (msg.currentHonbaCount != void 0) {
      writer.writeInt32(11, msg.currentHonbaCount);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.status = SessionStatus._fromInt(reader.readEnum());
          break;
        }
        case 2: {
          msg.mayDefinalize = reader.readBool();
          break;
        }
        case 3: {
          msg.sessionHash = reader.readString();
          break;
        }
        case 5: {
          msg.tableIndex = reader.readInt32();
          break;
        }
        case 6: {
          msg.lastRound = Round.initialize();
          reader.readMessage(msg.lastRound, Round._readMessage);
          break;
        }
        case 7: {
          msg.currentRoundIndex = reader.readInt32();
          break;
        }
        case 8: {
          const m = IntermediateResultOfSession.initialize();
          reader.readMessage(m, IntermediateResultOfSession._readMessage);
          msg.scores.push(m);
          break;
        }
        case 9: {
          const m = RegisteredPlayer.initialize();
          reader.readMessage(m, RegisteredPlayer._readMessage);
          msg.players.push(m);
          break;
        }
        case 10: {
          msg.extraTime = reader.readInt32();
          break;
        }
        case 11: {
          msg.currentHonbaCount = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const Achievement = {
  /**
   * Serializes Achievement to protobuf.
   */
  encode: function(msg) {
    return Achievement._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes Achievement from protobuf.
   */
  decode: function(bytes) {
    return Achievement._readMessage(
      Achievement.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes Achievement with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      achievementId: "",
      achievementData: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.achievementId) {
      writer.writeString(1, msg.achievementId);
    }
    if (msg.achievementData) {
      writer.writeString(2, msg.achievementData);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.achievementId = reader.readString();
          break;
        }
        case 2: {
          msg.achievementData = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const LocalIdMapping = {
  /**
   * Serializes LocalIdMapping to protobuf.
   */
  encode: function(msg) {
    return LocalIdMapping._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes LocalIdMapping from protobuf.
   */
  decode: function(bytes) {
    return LocalIdMapping._readMessage(
      LocalIdMapping.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes LocalIdMapping with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerId: 0,
      localId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.playerId) {
      writer.writeInt32(1, msg.playerId);
    }
    if (msg.localId) {
      writer.writeInt32(2, msg.localId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.playerId = reader.readInt32();
          break;
        }
        case 2: {
          msg.localId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const TeamMapping = {
  /**
   * Serializes TeamMapping to protobuf.
   */
  encode: function(msg) {
    return TeamMapping._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes TeamMapping from protobuf.
   */
  decode: function(bytes) {
    return TeamMapping._readMessage(
      TeamMapping.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes TeamMapping with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerId: 0,
      teamName: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.playerId) {
      writer.writeInt32(1, msg.playerId);
    }
    if (msg.teamName) {
      writer.writeString(2, msg.teamName);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.playerId = reader.readInt32();
          break;
        }
        case 2: {
          msg.teamName = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PlayerSeating = {
  /**
   * Serializes PlayerSeating to protobuf.
   */
  encode: function(msg) {
    return PlayerSeating._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PlayerSeating from protobuf.
   */
  decode: function(bytes) {
    return PlayerSeating._readMessage(
      PlayerSeating.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PlayerSeating with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      order: 0,
      playerId: 0,
      sessionId: 0,
      tableIndex: 0,
      rating: 0,
      playerTitle: "",
      hasAvatar: false,
      lastUpdate: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.order) {
      writer.writeInt32(1, msg.order);
    }
    if (msg.playerId) {
      writer.writeInt32(2, msg.playerId);
    }
    if (msg.sessionId) {
      writer.writeInt32(3, msg.sessionId);
    }
    if (msg.tableIndex) {
      writer.writeInt32(4, msg.tableIndex);
    }
    if (msg.rating) {
      writer.writeFloat(5, msg.rating);
    }
    if (msg.playerTitle) {
      writer.writeString(6, msg.playerTitle);
    }
    if (msg.hasAvatar) {
      writer.writeBool(7, msg.hasAvatar);
    }
    if (msg.lastUpdate) {
      writer.writeString(8, msg.lastUpdate);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.order = reader.readInt32();
          break;
        }
        case 2: {
          msg.playerId = reader.readInt32();
          break;
        }
        case 3: {
          msg.sessionId = reader.readInt32();
          break;
        }
        case 4: {
          msg.tableIndex = reader.readInt32();
          break;
        }
        case 5: {
          msg.rating = reader.readFloat();
          break;
        }
        case 6: {
          msg.playerTitle = reader.readString();
          break;
        }
        case 7: {
          msg.hasAvatar = reader.readBool();
          break;
        }
        case 8: {
          msg.lastUpdate = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PlayerSeatingSwiss = {
  /**
   * Serializes PlayerSeatingSwiss to protobuf.
   */
  encode: function(msg) {
    return PlayerSeatingSwiss._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PlayerSeatingSwiss from protobuf.
   */
  decode: function(bytes) {
    return PlayerSeatingSwiss._readMessage(
      PlayerSeatingSwiss.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PlayerSeatingSwiss with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.playerId) {
      writer.writeInt32(1, msg.playerId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.playerId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const TableItemSwiss = {
  /**
   * Serializes TableItemSwiss to protobuf.
   */
  encode: function(msg) {
    return TableItemSwiss._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes TableItemSwiss from protobuf.
   */
  decode: function(bytes) {
    return TableItemSwiss._readMessage(
      TableItemSwiss.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes TableItemSwiss with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      players: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.players?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.players,
        PlayerSeatingSwiss._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = PlayerSeatingSwiss.initialize();
          reader.readMessage(m, PlayerSeatingSwiss._readMessage);
          msg.players.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PrescriptedTable = {
  /**
   * Serializes PrescriptedTable to protobuf.
   */
  encode: function(msg) {
    return PrescriptedTable._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PrescriptedTable from protobuf.
   */
  decode: function(bytes) {
    return PrescriptedTable._readMessage(
      PrescriptedTable.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PrescriptedTable with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      players: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.players?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.players,
        RegisteredPlayer._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = RegisteredPlayer.initialize();
          reader.readMessage(m, RegisteredPlayer._readMessage);
          msg.players.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const Chombo = {
  /**
   * Serializes Chombo to protobuf.
   */
  encode: function(msg) {
    return Chombo._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes Chombo from protobuf.
   */
  decode: function(bytes) {
    return Chombo._readMessage(
      Chombo.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes Chombo with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerId: 0,
      amount: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.playerId) {
      writer.writeInt32(1, msg.playerId);
    }
    if (msg.amount) {
      writer.writeFloat(2, msg.amount);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.playerId = reader.readInt32();
          break;
        }
        case 2: {
          msg.amount = reader.readFloat();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const SessionState = {
  /**
   * Serializes SessionState to protobuf.
   */
  encode: function(msg) {
    return SessionState._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes SessionState from protobuf.
   */
  decode: function(bytes) {
    return SessionState._readMessage(
      SessionState.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes SessionState with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      dealer: 0,
      roundIndex: 0,
      riichiCount: 0,
      honbaCount: 0,
      scores: [],
      finished: false,
      lastHandStarted: false,
      chombo: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.dealer) {
      writer.writeInt32(1, msg.dealer);
    }
    if (msg.roundIndex) {
      writer.writeInt32(2, msg.roundIndex);
    }
    if (msg.riichiCount) {
      writer.writeInt32(3, msg.riichiCount);
    }
    if (msg.honbaCount) {
      writer.writeInt32(4, msg.honbaCount);
    }
    if (msg.scores?.length) {
      writer.writeRepeatedMessage(
        5,
        msg.scores,
        IntermediateResultOfSession._writeMessage
      );
    }
    if (msg.finished) {
      writer.writeBool(6, msg.finished);
    }
    if (msg.lastHandStarted) {
      writer.writeBool(8, msg.lastHandStarted);
    }
    if (msg.chombo?.length) {
      writer.writeRepeatedMessage(9, msg.chombo, Chombo._writeMessage);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.dealer = reader.readInt32();
          break;
        }
        case 2: {
          msg.roundIndex = reader.readInt32();
          break;
        }
        case 3: {
          msg.riichiCount = reader.readInt32();
          break;
        }
        case 4: {
          msg.honbaCount = reader.readInt32();
          break;
        }
        case 5: {
          const m = IntermediateResultOfSession.initialize();
          reader.readMessage(m, IntermediateResultOfSession._readMessage);
          msg.scores.push(m);
          break;
        }
        case 6: {
          msg.finished = reader.readBool();
          break;
        }
        case 8: {
          msg.lastHandStarted = reader.readBool();
          break;
        }
        case 9: {
          const m = Chombo.initialize();
          reader.readMessage(m, Chombo._readMessage);
          msg.chombo.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const Uma = {
  /**
   * Serializes Uma to protobuf.
   */
  encode: function(msg) {
    return Uma._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes Uma from protobuf.
   */
  decode: function(bytes) {
    return Uma._readMessage(
      Uma.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes Uma with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      place1: 0,
      place2: 0,
      place3: 0,
      place4: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.place1) {
      writer.writeInt32(1, msg.place1);
    }
    if (msg.place2) {
      writer.writeInt32(2, msg.place2);
    }
    if (msg.place3) {
      writer.writeInt32(3, msg.place3);
    }
    if (msg.place4) {
      writer.writeInt32(4, msg.place4);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.place1 = reader.readInt32();
          break;
        }
        case 2: {
          msg.place2 = reader.readInt32();
          break;
        }
        case 3: {
          msg.place3 = reader.readInt32();
          break;
        }
        case 4: {
          msg.place4 = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const ComplexUma = {
  /**
   * Serializes ComplexUma to protobuf.
   */
  encode: function(msg) {
    return ComplexUma._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes ComplexUma from protobuf.
   */
  decode: function(bytes) {
    return ComplexUma._readMessage(
      ComplexUma.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes ComplexUma with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      neg1: Uma.initialize(),
      neg3: Uma.initialize(),
      otherwise: Uma.initialize(),
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.neg1) {
      writer.writeMessage(1, msg.neg1, Uma._writeMessage);
    }
    if (msg.neg3) {
      writer.writeMessage(2, msg.neg3, Uma._writeMessage);
    }
    if (msg.otherwise) {
      writer.writeMessage(3, msg.otherwise, Uma._writeMessage);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          reader.readMessage(msg.neg1, Uma._readMessage);
          break;
        }
        case 2: {
          reader.readMessage(msg.neg3, Uma._readMessage);
          break;
        }
        case 3: {
          reader.readMessage(msg.otherwise, Uma._readMessage);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const RulesetConfig = {
  /**
   * Serializes RulesetConfig to protobuf.
   */
  encode: function(msg) {
    return RulesetConfig._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes RulesetConfig from protobuf.
   */
  decode: function(bytes) {
    return RulesetConfig._readMessage(
      RulesetConfig.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes RulesetConfig with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      complexUma: ComplexUma.initialize(),
      endingPolicy: EndingPolicy._fromInt(0),
      uma: Uma.initialize(),
      umaType: UmaType._fromInt(0),
      doubleronHonbaAtamahane: false,
      doubleronRiichiAtamahane: false,
      equalizeUma: false,
      extraChomboPayments: false,
      playAdditionalRounds: false,
      riichiGoesToWinner: false,
      tonpuusen: false,
      withAbortives: false,
      withAtamahane: false,
      withTobi: false,
      withKazoe: false,
      withKiriageMangan: false,
      withKuitan: false,
      withLeadingDealerGameOver: false,
      withMultiYakumans: false,
      withNagashiMangan: false,
      withWinningDealerHonbaSkipped: false,
      chipsValue: 0,
      chomboAmount: 0,
      gameExpirationTime: 0,
      goalPoints: 0,
      maxPenalty: 0,
      minPenalty: 0,
      oka: 0,
      penaltyStep: 0,
      replacementPlayerFixedPoints: 0,
      replacementPlayerOverrideUma: 0,
      startPoints: 0,
      startRating: 0,
      allowedYaku: [],
      yakuWithPao: [],
      withYakitori: false,
      yakitoriPenalty: 0,
      doubleYakuman: [],
      useAggregatedYakuhai: false,
      withSanma: false,
      sanmaDrawPayments: 0,
      sanmaChomboPayments: 0,
      chomboCountsAsHand: false,
      honbaValuePerPlayer: 0,
      allowTripleRonWithAbortives: false,
      withAkadora: false,
      turnDuration: TurnDuration._fromInt(0),
      disableDoraHighlights: void 0,
      disableWaitPopups: void 0,
      delayedKanDora: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.complexUma) {
      writer.writeMessage(1, msg.complexUma, ComplexUma._writeMessage);
    }
    if (msg.endingPolicy && EndingPolicy._toInt(msg.endingPolicy)) {
      writer.writeEnum(2, EndingPolicy._toInt(msg.endingPolicy));
    }
    if (msg.uma) {
      writer.writeMessage(3, msg.uma, Uma._writeMessage);
    }
    if (msg.umaType && UmaType._toInt(msg.umaType)) {
      writer.writeEnum(4, UmaType._toInt(msg.umaType));
    }
    if (msg.doubleronHonbaAtamahane) {
      writer.writeBool(5, msg.doubleronHonbaAtamahane);
    }
    if (msg.doubleronRiichiAtamahane) {
      writer.writeBool(6, msg.doubleronRiichiAtamahane);
    }
    if (msg.equalizeUma) {
      writer.writeBool(7, msg.equalizeUma);
    }
    if (msg.extraChomboPayments) {
      writer.writeBool(8, msg.extraChomboPayments);
    }
    if (msg.playAdditionalRounds) {
      writer.writeBool(9, msg.playAdditionalRounds);
    }
    if (msg.riichiGoesToWinner) {
      writer.writeBool(10, msg.riichiGoesToWinner);
    }
    if (msg.tonpuusen) {
      writer.writeBool(11, msg.tonpuusen);
    }
    if (msg.withAbortives) {
      writer.writeBool(12, msg.withAbortives);
    }
    if (msg.withAtamahane) {
      writer.writeBool(13, msg.withAtamahane);
    }
    if (msg.withTobi) {
      writer.writeBool(14, msg.withTobi);
    }
    if (msg.withKazoe) {
      writer.writeBool(15, msg.withKazoe);
    }
    if (msg.withKiriageMangan) {
      writer.writeBool(16, msg.withKiriageMangan);
    }
    if (msg.withKuitan) {
      writer.writeBool(17, msg.withKuitan);
    }
    if (msg.withLeadingDealerGameOver) {
      writer.writeBool(18, msg.withLeadingDealerGameOver);
    }
    if (msg.withMultiYakumans) {
      writer.writeBool(19, msg.withMultiYakumans);
    }
    if (msg.withNagashiMangan) {
      writer.writeBool(20, msg.withNagashiMangan);
    }
    if (msg.withWinningDealerHonbaSkipped) {
      writer.writeBool(21, msg.withWinningDealerHonbaSkipped);
    }
    if (msg.chipsValue) {
      writer.writeInt32(22, msg.chipsValue);
    }
    if (msg.chomboAmount) {
      writer.writeInt32(23, msg.chomboAmount);
    }
    if (msg.gameExpirationTime) {
      writer.writeInt32(24, msg.gameExpirationTime);
    }
    if (msg.goalPoints) {
      writer.writeInt32(25, msg.goalPoints);
    }
    if (msg.maxPenalty) {
      writer.writeInt32(26, msg.maxPenalty);
    }
    if (msg.minPenalty) {
      writer.writeInt32(27, msg.minPenalty);
    }
    if (msg.oka) {
      writer.writeInt32(28, msg.oka);
    }
    if (msg.penaltyStep) {
      writer.writeInt32(29, msg.penaltyStep);
    }
    if (msg.replacementPlayerFixedPoints) {
      writer.writeInt32(30, msg.replacementPlayerFixedPoints);
    }
    if (msg.replacementPlayerOverrideUma) {
      writer.writeInt32(31, msg.replacementPlayerOverrideUma);
    }
    if (msg.startPoints) {
      writer.writeInt32(32, msg.startPoints);
    }
    if (msg.startRating) {
      writer.writeInt32(33, msg.startRating);
    }
    if (msg.allowedYaku?.length) {
      writer.writePackedInt32(34, msg.allowedYaku);
    }
    if (msg.yakuWithPao?.length) {
      writer.writePackedInt32(35, msg.yakuWithPao);
    }
    if (msg.withYakitori) {
      writer.writeBool(36, msg.withYakitori);
    }
    if (msg.yakitoriPenalty) {
      writer.writeInt32(37, msg.yakitoriPenalty);
    }
    if (msg.doubleYakuman?.length) {
      writer.writePackedInt32(40, msg.doubleYakuman);
    }
    if (msg.useAggregatedYakuhai) {
      writer.writeBool(41, msg.useAggregatedYakuhai);
    }
    if (msg.withSanma) {
      writer.writeBool(42, msg.withSanma);
    }
    if (msg.sanmaDrawPayments) {
      writer.writeInt32(43, msg.sanmaDrawPayments);
    }
    if (msg.sanmaChomboPayments) {
      writer.writeInt32(44, msg.sanmaChomboPayments);
    }
    if (msg.chomboCountsAsHand) {
      writer.writeBool(45, msg.chomboCountsAsHand);
    }
    if (msg.honbaValuePerPlayer) {
      writer.writeInt32(46, msg.honbaValuePerPlayer);
    }
    if (msg.allowTripleRonWithAbortives) {
      writer.writeBool(47, msg.allowTripleRonWithAbortives);
    }
    if (msg.withAkadora) {
      writer.writeBool(51, msg.withAkadora);
    }
    if (msg.turnDuration && TurnDuration._toInt(msg.turnDuration)) {
      writer.writeEnum(48, TurnDuration._toInt(msg.turnDuration));
    }
    if (msg.disableDoraHighlights != void 0) {
      writer.writeBool(49, msg.disableDoraHighlights);
    }
    if (msg.disableWaitPopups != void 0) {
      writer.writeBool(50, msg.disableWaitPopups);
    }
    if (msg.delayedKanDora != void 0) {
      writer.writeBool(52, msg.delayedKanDora);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          reader.readMessage(msg.complexUma, ComplexUma._readMessage);
          break;
        }
        case 2: {
          msg.endingPolicy = EndingPolicy._fromInt(reader.readEnum());
          break;
        }
        case 3: {
          reader.readMessage(msg.uma, Uma._readMessage);
          break;
        }
        case 4: {
          msg.umaType = UmaType._fromInt(reader.readEnum());
          break;
        }
        case 5: {
          msg.doubleronHonbaAtamahane = reader.readBool();
          break;
        }
        case 6: {
          msg.doubleronRiichiAtamahane = reader.readBool();
          break;
        }
        case 7: {
          msg.equalizeUma = reader.readBool();
          break;
        }
        case 8: {
          msg.extraChomboPayments = reader.readBool();
          break;
        }
        case 9: {
          msg.playAdditionalRounds = reader.readBool();
          break;
        }
        case 10: {
          msg.riichiGoesToWinner = reader.readBool();
          break;
        }
        case 11: {
          msg.tonpuusen = reader.readBool();
          break;
        }
        case 12: {
          msg.withAbortives = reader.readBool();
          break;
        }
        case 13: {
          msg.withAtamahane = reader.readBool();
          break;
        }
        case 14: {
          msg.withTobi = reader.readBool();
          break;
        }
        case 15: {
          msg.withKazoe = reader.readBool();
          break;
        }
        case 16: {
          msg.withKiriageMangan = reader.readBool();
          break;
        }
        case 17: {
          msg.withKuitan = reader.readBool();
          break;
        }
        case 18: {
          msg.withLeadingDealerGameOver = reader.readBool();
          break;
        }
        case 19: {
          msg.withMultiYakumans = reader.readBool();
          break;
        }
        case 20: {
          msg.withNagashiMangan = reader.readBool();
          break;
        }
        case 21: {
          msg.withWinningDealerHonbaSkipped = reader.readBool();
          break;
        }
        case 22: {
          msg.chipsValue = reader.readInt32();
          break;
        }
        case 23: {
          msg.chomboAmount = reader.readInt32();
          break;
        }
        case 24: {
          msg.gameExpirationTime = reader.readInt32();
          break;
        }
        case 25: {
          msg.goalPoints = reader.readInt32();
          break;
        }
        case 26: {
          msg.maxPenalty = reader.readInt32();
          break;
        }
        case 27: {
          msg.minPenalty = reader.readInt32();
          break;
        }
        case 28: {
          msg.oka = reader.readInt32();
          break;
        }
        case 29: {
          msg.penaltyStep = reader.readInt32();
          break;
        }
        case 30: {
          msg.replacementPlayerFixedPoints = reader.readInt32();
          break;
        }
        case 31: {
          msg.replacementPlayerOverrideUma = reader.readInt32();
          break;
        }
        case 32: {
          msg.startPoints = reader.readInt32();
          break;
        }
        case 33: {
          msg.startRating = reader.readInt32();
          break;
        }
        case 34: {
          if (reader.isDelimited()) {
            msg.allowedYaku.push(...reader.readPackedInt32());
          } else {
            msg.allowedYaku.push(reader.readInt32());
          }
          break;
        }
        case 35: {
          if (reader.isDelimited()) {
            msg.yakuWithPao.push(...reader.readPackedInt32());
          } else {
            msg.yakuWithPao.push(reader.readInt32());
          }
          break;
        }
        case 36: {
          msg.withYakitori = reader.readBool();
          break;
        }
        case 37: {
          msg.yakitoriPenalty = reader.readInt32();
          break;
        }
        case 40: {
          if (reader.isDelimited()) {
            msg.doubleYakuman.push(...reader.readPackedInt32());
          } else {
            msg.doubleYakuman.push(reader.readInt32());
          }
          break;
        }
        case 41: {
          msg.useAggregatedYakuhai = reader.readBool();
          break;
        }
        case 42: {
          msg.withSanma = reader.readBool();
          break;
        }
        case 43: {
          msg.sanmaDrawPayments = reader.readInt32();
          break;
        }
        case 44: {
          msg.sanmaChomboPayments = reader.readInt32();
          break;
        }
        case 45: {
          msg.chomboCountsAsHand = reader.readBool();
          break;
        }
        case 46: {
          msg.honbaValuePerPlayer = reader.readInt32();
          break;
        }
        case 47: {
          msg.allowTripleRonWithAbortives = reader.readBool();
          break;
        }
        case 51: {
          msg.withAkadora = reader.readBool();
          break;
        }
        case 48: {
          msg.turnDuration = TurnDuration._fromInt(reader.readEnum());
          break;
        }
        case 49: {
          msg.disableDoraHighlights = reader.readBool();
          break;
        }
        case 50: {
          msg.disableWaitPopups = reader.readBool();
          break;
        }
        case 52: {
          msg.delayedKanDora = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const MajsoulSearchEx = {
  /**
   * Serializes MajsoulSearchEx to protobuf.
   */
  encode: function(msg) {
    return MajsoulSearchEx._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes MajsoulSearchEx from protobuf.
   */
  decode: function(bytes) {
    return MajsoulSearchEx._readMessage(
      MajsoulSearchEx.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes MajsoulSearchEx with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      nickname: "",
      accountId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.nickname) {
      writer.writeString(1, msg.nickname);
    }
    if (msg.accountId) {
      writer.writeInt32(2, msg.accountId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.nickname = reader.readString();
          break;
        }
        case 2: {
          msg.accountId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const MajsoulPersonMapping = {
  /**
   * Serializes MajsoulPersonMapping to protobuf.
   */
  encode: function(msg) {
    return MajsoulPersonMapping._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes MajsoulPersonMapping from protobuf.
   */
  decode: function(bytes) {
    return MajsoulPersonMapping._readMessage(
      MajsoulPersonMapping.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes MajsoulPersonMapping with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      nickname: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    if (msg.nickname) {
      writer.writeString(2, msg.nickname);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        case 2: {
          msg.nickname = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const GenericSuccessResponse = {
  /**
   * Serializes GenericSuccessResponse to protobuf.
   */
  encode: function(msg) {
    return GenericSuccessResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes GenericSuccessResponse from protobuf.
   */
  decode: function(bytes) {
    return GenericSuccessResponse._readMessage(
      GenericSuccessResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes GenericSuccessResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      success: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.success) {
      writer.writeBool(1, msg.success);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.success = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const GenericEventPayload = {
  /**
   * Serializes GenericEventPayload to protobuf.
   */
  encode: function(msg) {
    return GenericEventPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes GenericEventPayload from protobuf.
   */
  decode: function(bytes) {
    return GenericEventPayload._readMessage(
      GenericEventPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes GenericEventPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      eventId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.eventId) {
      writer.writeInt32(1, msg.eventId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.eventId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const GenericSessionPayload = {
  /**
   * Serializes GenericSessionPayload to protobuf.
   */
  encode: function(msg) {
    return GenericSessionPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes GenericSessionPayload from protobuf.
   */
  decode: function(bytes) {
    return GenericSessionPayload._readMessage(
      GenericSessionPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes GenericSessionPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      sessionHash: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.sessionHash) {
      writer.writeString(1, msg.sessionHash);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.sessionHash = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const EventTypeJSON = {
  EVENT_TYPE_UNSPECIFIED: "EVENT_TYPE_UNSPECIFIED",
  EVENT_TYPE_TOURNAMENT: "EVENT_TYPE_TOURNAMENT",
  EVENT_TYPE_LOCAL: "EVENT_TYPE_LOCAL",
  EVENT_TYPE_ONLINE: "EVENT_TYPE_ONLINE",
  EVENT_TYPE_PANTHEON: "EVENT_TYPE_PANTHEON",
  EVENT_TYPE_ONLINE_TOURNAMENT: "EVENT_TYPE_ONLINE_TOURNAMENT",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "EVENT_TYPE_UNSPECIFIED";
      }
      case 1: {
        return "EVENT_TYPE_TOURNAMENT";
      }
      case 2: {
        return "EVENT_TYPE_LOCAL";
      }
      case 3: {
        return "EVENT_TYPE_ONLINE";
      }
      case 4: {
        return "EVENT_TYPE_PANTHEON";
      }
      case 5: {
        return "EVENT_TYPE_ONLINE_TOURNAMENT";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "EVENT_TYPE_UNSPECIFIED": {
        return 0;
      }
      case "EVENT_TYPE_TOURNAMENT": {
        return 1;
      }
      case "EVENT_TYPE_LOCAL": {
        return 2;
      }
      case "EVENT_TYPE_ONLINE": {
        return 3;
      }
      case "EVENT_TYPE_PANTHEON": {
        return 4;
      }
      case "EVENT_TYPE_ONLINE_TOURNAMENT": {
        return 5;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const TournamentGamesStatusJSON = {
  TOURNAMENT_GAMES_STATUS_UNSPECIFIED: "TOURNAMENT_GAMES_STATUS_UNSPECIFIED",
  TOURNAMENT_GAMES_STATUS_SEATING_READY: "TOURNAMENT_GAMES_STATUS_SEATING_READY",
  TOURNAMENT_GAMES_STATUS_STARTED: "TOURNAMENT_GAMES_STATUS_STARTED",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "TOURNAMENT_GAMES_STATUS_UNSPECIFIED";
      }
      case 1: {
        return "TOURNAMENT_GAMES_STATUS_SEATING_READY";
      }
      case 2: {
        return "TOURNAMENT_GAMES_STATUS_STARTED";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "TOURNAMENT_GAMES_STATUS_UNSPECIFIED": {
        return 0;
      }
      case "TOURNAMENT_GAMES_STATUS_SEATING_READY": {
        return 1;
      }
      case "TOURNAMENT_GAMES_STATUS_STARTED": {
        return 2;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const RoundOutcomeJSON = {
  ROUND_OUTCOME_UNSPECIFIED: "ROUND_OUTCOME_UNSPECIFIED",
  ROUND_OUTCOME_RON: "ROUND_OUTCOME_RON",
  ROUND_OUTCOME_TSUMO: "ROUND_OUTCOME_TSUMO",
  ROUND_OUTCOME_DRAW: "ROUND_OUTCOME_DRAW",
  ROUND_OUTCOME_ABORT: "ROUND_OUTCOME_ABORT",
  ROUND_OUTCOME_CHOMBO: "ROUND_OUTCOME_CHOMBO",
  ROUND_OUTCOME_NAGASHI: "ROUND_OUTCOME_NAGASHI",
  ROUND_OUTCOME_MULTIRON: "ROUND_OUTCOME_MULTIRON",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "ROUND_OUTCOME_UNSPECIFIED";
      }
      case 1: {
        return "ROUND_OUTCOME_RON";
      }
      case 2: {
        return "ROUND_OUTCOME_TSUMO";
      }
      case 3: {
        return "ROUND_OUTCOME_DRAW";
      }
      case 4: {
        return "ROUND_OUTCOME_ABORT";
      }
      case 5: {
        return "ROUND_OUTCOME_CHOMBO";
      }
      case 6: {
        return "ROUND_OUTCOME_NAGASHI";
      }
      case 7: {
        return "ROUND_OUTCOME_MULTIRON";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "ROUND_OUTCOME_UNSPECIFIED": {
        return 0;
      }
      case "ROUND_OUTCOME_RON": {
        return 1;
      }
      case "ROUND_OUTCOME_TSUMO": {
        return 2;
      }
      case "ROUND_OUTCOME_DRAW": {
        return 3;
      }
      case "ROUND_OUTCOME_ABORT": {
        return 4;
      }
      case "ROUND_OUTCOME_CHOMBO": {
        return 5;
      }
      case "ROUND_OUTCOME_NAGASHI": {
        return 6;
      }
      case "ROUND_OUTCOME_MULTIRON": {
        return 7;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const SessionStatusJSON = {
  SESSION_STATUS_UNSPECIFIED: "SESSION_STATUS_UNSPECIFIED",
  SESSION_STATUS_INPROGRESS: "SESSION_STATUS_INPROGRESS",
  SESSION_STATUS_PREFINISHED: "SESSION_STATUS_PREFINISHED",
  SESSION_STATUS_FINISHED: "SESSION_STATUS_FINISHED",
  SESSION_STATUS_CANCELLED: "SESSION_STATUS_CANCELLED",
  SESSION_STATUS_PLANNED: "SESSION_STATUS_PLANNED",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "SESSION_STATUS_UNSPECIFIED";
      }
      case 1: {
        return "SESSION_STATUS_INPROGRESS";
      }
      case 2: {
        return "SESSION_STATUS_PREFINISHED";
      }
      case 3: {
        return "SESSION_STATUS_FINISHED";
      }
      case 4: {
        return "SESSION_STATUS_CANCELLED";
      }
      case 5: {
        return "SESSION_STATUS_PLANNED";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "SESSION_STATUS_UNSPECIFIED": {
        return 0;
      }
      case "SESSION_STATUS_INPROGRESS": {
        return 1;
      }
      case "SESSION_STATUS_PREFINISHED": {
        return 2;
      }
      case "SESSION_STATUS_FINISHED": {
        return 3;
      }
      case "SESSION_STATUS_CANCELLED": {
        return 4;
      }
      case "SESSION_STATUS_PLANNED": {
        return 5;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const WindShuffleModeJSON = {
  WIND_SHUFFLE_MODE_UNSPECIFIED: "WIND_SHUFFLE_MODE_UNSPECIFIED",
  WIND_SHUFFLE_MODE_RANDOM: "WIND_SHUFFLE_MODE_RANDOM",
  WIND_SHUFFLE_MODE_BALANCED: "WIND_SHUFFLE_MODE_BALANCED",
  WIND_SHUFFLE_MODE_PRESCRIPTED: "WIND_SHUFFLE_MODE_PRESCRIPTED",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "WIND_SHUFFLE_MODE_UNSPECIFIED";
      }
      case 1: {
        return "WIND_SHUFFLE_MODE_RANDOM";
      }
      case 2: {
        return "WIND_SHUFFLE_MODE_BALANCED";
      }
      case 3: {
        return "WIND_SHUFFLE_MODE_PRESCRIPTED";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "WIND_SHUFFLE_MODE_UNSPECIFIED": {
        return 0;
      }
      case "WIND_SHUFFLE_MODE_RANDOM": {
        return 1;
      }
      case "WIND_SHUFFLE_MODE_BALANCED": {
        return 2;
      }
      case "WIND_SHUFFLE_MODE_PRESCRIPTED": {
        return 3;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const UmaTypeJSON = {
  UMA_TYPE_UNSPECIFIED: "UMA_TYPE_UNSPECIFIED",
  UMA_TYPE_UMA_SIMPLE: "UMA_TYPE_UMA_SIMPLE",
  UMA_TYPE_UMA_COMPLEX: "UMA_TYPE_UMA_COMPLEX",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "UMA_TYPE_UNSPECIFIED";
      }
      case 1: {
        return "UMA_TYPE_UMA_SIMPLE";
      }
      case 2: {
        return "UMA_TYPE_UMA_COMPLEX";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "UMA_TYPE_UNSPECIFIED": {
        return 0;
      }
      case "UMA_TYPE_UMA_SIMPLE": {
        return 1;
      }
      case "UMA_TYPE_UMA_COMPLEX": {
        return 2;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const EndingPolicyJSON = {
  ENDING_POLICY_EP_UNSPECIFIED: "ENDING_POLICY_EP_UNSPECIFIED",
  ENDING_POLICY_EP_ONE_MORE_HAND: "ENDING_POLICY_EP_ONE_MORE_HAND",
  ENDING_POLICY_EP_END_AFTER_HAND: "ENDING_POLICY_EP_END_AFTER_HAND",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "ENDING_POLICY_EP_UNSPECIFIED";
      }
      case 1: {
        return "ENDING_POLICY_EP_ONE_MORE_HAND";
      }
      case 2: {
        return "ENDING_POLICY_EP_END_AFTER_HAND";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "ENDING_POLICY_EP_UNSPECIFIED": {
        return 0;
      }
      case "ENDING_POLICY_EP_ONE_MORE_HAND": {
        return 1;
      }
      case "ENDING_POLICY_EP_END_AFTER_HAND": {
        return 2;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const PlatformTypeJSON = {
  PLATFORM_TYPE_UNSPECIFIED: "PLATFORM_TYPE_UNSPECIFIED",
  PLATFORM_TYPE_TENHOUNET: "PLATFORM_TYPE_TENHOUNET",
  PLATFORM_TYPE_MAHJONGSOUL: "PLATFORM_TYPE_MAHJONGSOUL",
  PLATFORM_TYPE_RONIN: "PLATFORM_TYPE_RONIN",
  PLATFORM_TYPE_PANTHEON: "PLATFORM_TYPE_PANTHEON",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "PLATFORM_TYPE_UNSPECIFIED";
      }
      case 1: {
        return "PLATFORM_TYPE_TENHOUNET";
      }
      case 2: {
        return "PLATFORM_TYPE_MAHJONGSOUL";
      }
      case 3: {
        return "PLATFORM_TYPE_RONIN";
      }
      case 4: {
        return "PLATFORM_TYPE_PANTHEON";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "PLATFORM_TYPE_UNSPECIFIED": {
        return 0;
      }
      case "PLATFORM_TYPE_TENHOUNET": {
        return 1;
      }
      case "PLATFORM_TYPE_MAHJONGSOUL": {
        return 2;
      }
      case "PLATFORM_TYPE_RONIN": {
        return 3;
      }
      case "PLATFORM_TYPE_PANTHEON": {
        return 4;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const TurnDurationJSON = {
  TURN_DURATION_UNSPECIFIED: "TURN_DURATION_UNSPECIFIED",
  TURN_DURATION_60_20: "TURN_DURATION_60_20",
  TURN_DURATION_30_10: "TURN_DURATION_30_10",
  TURN_DURATION_20_5: "TURN_DURATION_20_5",
  TURN_DURATION_10_3: "TURN_DURATION_10_3",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "TURN_DURATION_UNSPECIFIED";
      }
      case 1: {
        return "TURN_DURATION_60_20";
      }
      case 2: {
        return "TURN_DURATION_30_10";
      }
      case 3: {
        return "TURN_DURATION_20_5";
      }
      case 4: {
        return "TURN_DURATION_10_3";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "TURN_DURATION_UNSPECIFIED": {
        return 0;
      }
      case "TURN_DURATION_60_20": {
        return 1;
      }
      case "TURN_DURATION_30_10": {
        return 2;
      }
      case "TURN_DURATION_20_5": {
        return 3;
      }
      case "TURN_DURATION_10_3": {
        return 4;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const EventAdminJSON = {
  /**
   * Serializes EventAdmin to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(EventAdminJSON._writeMessage(msg));
  },
  /**
   * Deserializes EventAdmin from JSON.
   */
  decode: function(json) {
    return EventAdminJSON._readMessage(
      EventAdminJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes EventAdmin with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ruleId: 0,
      personId: 0,
      personName: "",
      hasAvatar: false,
      lastUpdate: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ruleId) {
      json["ruleId"] = msg.ruleId;
    }
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.personName) {
      json["personName"] = msg.personName;
    }
    if (msg.hasAvatar) {
      json["hasAvatar"] = msg.hasAvatar;
    }
    if (msg.lastUpdate) {
      json["lastUpdate"] = msg.lastUpdate;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ruleId_ = json["ruleId"] ?? json["rule_id"];
    if (_ruleId_) {
      msg.ruleId = protoscript.parseNumber(_ruleId_);
    }
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _personName_ = json["personName"] ?? json["person_name"];
    if (_personName_) {
      msg.personName = _personName_;
    }
    const _hasAvatar_ = json["hasAvatar"] ?? json["has_avatar"];
    if (_hasAvatar_) {
      msg.hasAvatar = _hasAvatar_;
    }
    const _lastUpdate_ = json["lastUpdate"] ?? json["last_update"];
    if (_lastUpdate_) {
      msg.lastUpdate = _lastUpdate_;
    }
    return msg;
  }
};
export const EventRefereeJSON = {
  /**
   * Serializes EventReferee to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(EventRefereeJSON._writeMessage(msg));
  },
  /**
   * Deserializes EventReferee from JSON.
   */
  decode: function(json) {
    return EventRefereeJSON._readMessage(
      EventRefereeJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes EventReferee with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ruleId: 0,
      personId: 0,
      personName: "",
      hasAvatar: false,
      lastUpdate: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ruleId) {
      json["ruleId"] = msg.ruleId;
    }
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.personName) {
      json["personName"] = msg.personName;
    }
    if (msg.hasAvatar) {
      json["hasAvatar"] = msg.hasAvatar;
    }
    if (msg.lastUpdate) {
      json["lastUpdate"] = msg.lastUpdate;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ruleId_ = json["ruleId"] ?? json["rule_id"];
    if (_ruleId_) {
      msg.ruleId = protoscript.parseNumber(_ruleId_);
    }
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _personName_ = json["personName"] ?? json["person_name"];
    if (_personName_) {
      msg.personName = _personName_;
    }
    const _hasAvatar_ = json["hasAvatar"] ?? json["has_avatar"];
    if (_hasAvatar_) {
      msg.hasAvatar = _hasAvatar_;
    }
    const _lastUpdate_ = json["lastUpdate"] ?? json["last_update"];
    if (_lastUpdate_) {
      msg.lastUpdate = _lastUpdate_;
    }
    return msg;
  }
};
export const PersonJSON = {
  /**
   * Serializes Person to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PersonJSON._writeMessage(msg));
  },
  /**
   * Deserializes Person from JSON.
   */
  decode: function(json) {
    return PersonJSON._readMessage(PersonJSON.initialize(), JSON.parse(json));
  },
  /**
   * Initializes Person with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      city: "",
      tenhouId: "",
      title: "",
      hasAvatar: false,
      lastUpdate: "",
      roninId: "",
      nickname: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.city) {
      json["city"] = msg.city;
    }
    if (msg.tenhouId) {
      json["tenhouId"] = msg.tenhouId;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.hasAvatar) {
      json["hasAvatar"] = msg.hasAvatar;
    }
    if (msg.lastUpdate) {
      json["lastUpdate"] = msg.lastUpdate;
    }
    if (msg.roninId) {
      json["roninId"] = msg.roninId;
    }
    if (msg.nickname != void 0) {
      json["nickname"] = msg.nickname;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = protoscript.parseNumber(_id_);
    }
    const _city_ = json["city"];
    if (_city_) {
      msg.city = _city_;
    }
    const _tenhouId_ = json["tenhouId"] ?? json["tenhou_id"];
    if (_tenhouId_) {
      msg.tenhouId = _tenhouId_;
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _hasAvatar_ = json["hasAvatar"] ?? json["has_avatar"];
    if (_hasAvatar_) {
      msg.hasAvatar = _hasAvatar_;
    }
    const _lastUpdate_ = json["lastUpdate"] ?? json["last_update"];
    if (_lastUpdate_) {
      msg.lastUpdate = _lastUpdate_;
    }
    const _roninId_ = json["roninId"] ?? json["ronin_id"];
    if (_roninId_) {
      msg.roninId = _roninId_;
    }
    const _nickname_ = json["nickname"];
    if (_nickname_) {
      msg.nickname = _nickname_;
    }
    return msg;
  }
};
export const PersonExJSON = {
  /**
   * Serializes PersonEx to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PersonExJSON._writeMessage(msg));
  },
  /**
   * Deserializes PersonEx from JSON.
   */
  decode: function(json) {
    return PersonExJSON._readMessage(
      PersonExJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonEx with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      city: "",
      tenhouId: "",
      title: "",
      country: "",
      email: "",
      phone: "",
      hasAvatar: false,
      lastUpdate: "",
      msNickname: "",
      msAccountId: 0,
      telegramId: "",
      notifications: "",
      roninId: "",
      nickname: void 0,
      codeAccount: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.city) {
      json["city"] = msg.city;
    }
    if (msg.tenhouId) {
      json["tenhouId"] = msg.tenhouId;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.country) {
      json["country"] = msg.country;
    }
    if (msg.email) {
      json["email"] = msg.email;
    }
    if (msg.phone) {
      json["phone"] = msg.phone;
    }
    if (msg.hasAvatar) {
      json["hasAvatar"] = msg.hasAvatar;
    }
    if (msg.lastUpdate) {
      json["lastUpdate"] = msg.lastUpdate;
    }
    if (msg.msNickname) {
      json["msNickname"] = msg.msNickname;
    }
    if (msg.msAccountId) {
      json["msAccountId"] = msg.msAccountId;
    }
    if (msg.telegramId) {
      json["telegramId"] = msg.telegramId;
    }
    if (msg.notifications) {
      json["notifications"] = msg.notifications;
    }
    if (msg.roninId) {
      json["roninId"] = msg.roninId;
    }
    if (msg.nickname != void 0) {
      json["nickname"] = msg.nickname;
    }
    if (msg.codeAccount != void 0) {
      json["codeAccount"] = msg.codeAccount;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = protoscript.parseNumber(_id_);
    }
    const _city_ = json["city"];
    if (_city_) {
      msg.city = _city_;
    }
    const _tenhouId_ = json["tenhouId"] ?? json["tenhou_id"];
    if (_tenhouId_) {
      msg.tenhouId = _tenhouId_;
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _country_ = json["country"];
    if (_country_) {
      msg.country = _country_;
    }
    const _email_ = json["email"];
    if (_email_) {
      msg.email = _email_;
    }
    const _phone_ = json["phone"];
    if (_phone_) {
      msg.phone = _phone_;
    }
    const _hasAvatar_ = json["hasAvatar"] ?? json["has_avatar"];
    if (_hasAvatar_) {
      msg.hasAvatar = _hasAvatar_;
    }
    const _lastUpdate_ = json["lastUpdate"] ?? json["last_update"];
    if (_lastUpdate_) {
      msg.lastUpdate = _lastUpdate_;
    }
    const _msNickname_ = json["msNickname"] ?? json["ms_nickname"];
    if (_msNickname_) {
      msg.msNickname = _msNickname_;
    }
    const _msAccountId_ = json["msAccountId"] ?? json["ms_account_id"];
    if (_msAccountId_) {
      msg.msAccountId = protoscript.parseNumber(_msAccountId_);
    }
    const _telegramId_ = json["telegramId"] ?? json["telegram_id"];
    if (_telegramId_) {
      msg.telegramId = _telegramId_;
    }
    const _notifications_ = json["notifications"];
    if (_notifications_) {
      msg.notifications = _notifications_;
    }
    const _roninId_ = json["roninId"] ?? json["ronin_id"];
    if (_roninId_) {
      msg.roninId = _roninId_;
    }
    const _nickname_ = json["nickname"];
    if (_nickname_) {
      msg.nickname = _nickname_;
    }
    const _codeAccount_ = json["codeAccount"] ?? json["code_account"];
    if (_codeAccount_) {
      msg.codeAccount = _codeAccount_;
    }
    return msg;
  }
};
export const CountryJSON = {
  /**
   * Serializes Country to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(CountryJSON._writeMessage(msg));
  },
  /**
   * Deserializes Country from JSON.
   */
  decode: function(json) {
    return CountryJSON._readMessage(CountryJSON.initialize(), JSON.parse(json));
  },
  /**
   * Initializes Country with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      code: "",
      name: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.code) {
      json["code"] = msg.code;
    }
    if (msg.name) {
      json["name"] = msg.name;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _code_ = json["code"];
    if (_code_) {
      msg.code = _code_;
    }
    const _name_ = json["name"];
    if (_name_) {
      msg.name = _name_;
    }
    return msg;
  }
};
export const EventJSON = {
  /**
   * Serializes Event to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(EventJSON._writeMessage(msg));
  },
  /**
   * Deserializes Event from JSON.
   */
  decode: function(json) {
    return EventJSON._readMessage(EventJSON.initialize(), JSON.parse(json));
  },
  /**
   * Initializes Event with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      description: "",
      finished: false,
      isListed: false,
      isRatingShown: false,
      tournamentStarted: false,
      type: EventType._fromInt(0),
      isPrescripted: false,
      isTeam: false,
      hasSeries: false,
      withChips: false,
      minGamesCount: 0,
      achievementsShown: false,
      withYakitori: false,
      platformId: PlatformType._fromInt(0),
      allowManualAddReplay: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.description) {
      json["description"] = msg.description;
    }
    if (msg.finished) {
      json["finished"] = msg.finished;
    }
    if (msg.isListed) {
      json["isListed"] = msg.isListed;
    }
    if (msg.isRatingShown) {
      json["isRatingShown"] = msg.isRatingShown;
    }
    if (msg.tournamentStarted) {
      json["tournamentStarted"] = msg.tournamentStarted;
    }
    if (msg.type && EventTypeJSON._toInt(msg.type)) {
      json["type"] = msg.type;
    }
    if (msg.isPrescripted) {
      json["isPrescripted"] = msg.isPrescripted;
    }
    if (msg.isTeam) {
      json["isTeam"] = msg.isTeam;
    }
    if (msg.hasSeries) {
      json["hasSeries"] = msg.hasSeries;
    }
    if (msg.withChips) {
      json["withChips"] = msg.withChips;
    }
    if (msg.minGamesCount) {
      json["minGamesCount"] = msg.minGamesCount;
    }
    if (msg.achievementsShown) {
      json["achievementsShown"] = msg.achievementsShown;
    }
    if (msg.withYakitori) {
      json["withYakitori"] = msg.withYakitori;
    }
    if (msg.platformId && PlatformTypeJSON._toInt(msg.platformId)) {
      json["platformId"] = msg.platformId;
    }
    if (msg.allowManualAddReplay) {
      json["allowManualAddReplay"] = msg.allowManualAddReplay;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = protoscript.parseNumber(_id_);
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _description_ = json["description"];
    if (_description_) {
      msg.description = _description_;
    }
    const _finished_ = json["finished"];
    if (_finished_) {
      msg.finished = _finished_;
    }
    const _isListed_ = json["isListed"] ?? json["is_listed"];
    if (_isListed_) {
      msg.isListed = _isListed_;
    }
    const _isRatingShown_ = json["isRatingShown"] ?? json["is_rating_shown"];
    if (_isRatingShown_) {
      msg.isRatingShown = _isRatingShown_;
    }
    const _tournamentStarted_ = json["tournamentStarted"] ?? json["tournament_started"];
    if (_tournamentStarted_) {
      msg.tournamentStarted = _tournamentStarted_;
    }
    const _type_ = json["type"];
    if (_type_) {
      msg.type = EventType._fromInt(_type_);
    }
    const _isPrescripted_ = json["isPrescripted"] ?? json["is_prescripted"];
    if (_isPrescripted_) {
      msg.isPrescripted = _isPrescripted_;
    }
    const _isTeam_ = json["isTeam"] ?? json["is_team"];
    if (_isTeam_) {
      msg.isTeam = _isTeam_;
    }
    const _hasSeries_ = json["hasSeries"] ?? json["has_series"];
    if (_hasSeries_) {
      msg.hasSeries = _hasSeries_;
    }
    const _withChips_ = json["withChips"] ?? json["with_chips"];
    if (_withChips_) {
      msg.withChips = _withChips_;
    }
    const _minGamesCount_ = json["minGamesCount"] ?? json["min_games_count"];
    if (_minGamesCount_) {
      msg.minGamesCount = protoscript.parseNumber(_minGamesCount_);
    }
    const _achievementsShown_ = json["achievementsShown"] ?? json["achievements_shown"];
    if (_achievementsShown_) {
      msg.achievementsShown = _achievementsShown_;
    }
    const _withYakitori_ = json["withYakitori"] ?? json["with_yakitori"];
    if (_withYakitori_) {
      msg.withYakitori = _withYakitori_;
    }
    const _platformId_ = json["platformId"] ?? json["platform_id"];
    if (_platformId_) {
      msg.platformId = PlatformType._fromInt(_platformId_);
    }
    const _allowManualAddReplay_ = json["allowManualAddReplay"] ?? json["allow_manual_add_replay"];
    if (_allowManualAddReplay_) {
      msg.allowManualAddReplay = _allowManualAddReplay_;
    }
    return msg;
  }
};
export const MyEventJSON = {
  /**
   * Serializes MyEvent to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(MyEventJSON._writeMessage(msg));
  },
  /**
   * Deserializes MyEvent from JSON.
   */
  decode: function(json) {
    return MyEventJSON._readMessage(MyEventJSON.initialize(), JSON.parse(json));
  },
  /**
   * Initializes MyEvent with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      description: "",
      isOnline: false,
      platformId: PlatformType._fromInt(0),
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.description) {
      json["description"] = msg.description;
    }
    if (msg.isOnline) {
      json["isOnline"] = msg.isOnline;
    }
    if (msg.platformId && PlatformTypeJSON._toInt(msg.platformId)) {
      json["platformId"] = msg.platformId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = protoscript.parseNumber(_id_);
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _description_ = json["description"];
    if (_description_) {
      msg.description = _description_;
    }
    const _isOnline_ = json["isOnline"] ?? json["is_online"];
    if (_isOnline_) {
      msg.isOnline = _isOnline_;
    }
    const _platformId_ = json["platformId"] ?? json["platform_id"];
    if (_platformId_) {
      msg.platformId = PlatformType._fromInt(_platformId_);
    }
    return msg;
  }
};
export const GameConfigJSON = {
  /**
   * Serializes GameConfig to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(GameConfigJSON._writeMessage(msg));
  },
  /**
   * Deserializes GameConfig from JSON.
   */
  decode: function(json) {
    return GameConfigJSON._readMessage(
      GameConfigJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes GameConfig with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      rulesetTitle: "",
      eventTitle: "",
      eventDescription: "",
      eventStatHost: "",
      useTimer: false,
      usePenalty: false,
      gameDuration: 0,
      timezone: "",
      isOnline: false,
      isTeam: false,
      autoSeating: false,
      syncStart: false,
      syncEnd: false,
      allowPlayerAppend: false,
      seriesLength: 0,
      minGamesCount: 0,
      gamesStatus: TournamentGamesStatus._fromInt(0),
      hideResults: false,
      hideAddReplayButton: false,
      isPrescripted: false,
      isFinished: false,
      rulesetConfig: RulesetConfigJSON.initialize(),
      lobbyId: 0,
      allowViewOtherTables: false,
      windShuffleMode: void 0,
      freeParticipation: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.rulesetTitle) {
      json["rulesetTitle"] = msg.rulesetTitle;
    }
    if (msg.eventTitle) {
      json["eventTitle"] = msg.eventTitle;
    }
    if (msg.eventDescription) {
      json["eventDescription"] = msg.eventDescription;
    }
    if (msg.eventStatHost) {
      json["eventStatHost"] = msg.eventStatHost;
    }
    if (msg.useTimer) {
      json["useTimer"] = msg.useTimer;
    }
    if (msg.usePenalty) {
      json["usePenalty"] = msg.usePenalty;
    }
    if (msg.gameDuration) {
      json["gameDuration"] = msg.gameDuration;
    }
    if (msg.timezone) {
      json["timezone"] = msg.timezone;
    }
    if (msg.isOnline) {
      json["isOnline"] = msg.isOnline;
    }
    if (msg.isTeam) {
      json["isTeam"] = msg.isTeam;
    }
    if (msg.autoSeating) {
      json["autoSeating"] = msg.autoSeating;
    }
    if (msg.syncStart) {
      json["syncStart"] = msg.syncStart;
    }
    if (msg.syncEnd) {
      json["syncEnd"] = msg.syncEnd;
    }
    if (msg.allowPlayerAppend) {
      json["allowPlayerAppend"] = msg.allowPlayerAppend;
    }
    if (msg.seriesLength) {
      json["seriesLength"] = msg.seriesLength;
    }
    if (msg.minGamesCount) {
      json["minGamesCount"] = msg.minGamesCount;
    }
    if (msg.gamesStatus && TournamentGamesStatusJSON._toInt(msg.gamesStatus)) {
      json["gamesStatus"] = msg.gamesStatus;
    }
    if (msg.hideResults) {
      json["hideResults"] = msg.hideResults;
    }
    if (msg.hideAddReplayButton) {
      json["hideAddReplayButton"] = msg.hideAddReplayButton;
    }
    if (msg.isPrescripted) {
      json["isPrescripted"] = msg.isPrescripted;
    }
    if (msg.isFinished) {
      json["isFinished"] = msg.isFinished;
    }
    if (msg.rulesetConfig) {
      const _rulesetConfig_ = RulesetConfigJSON._writeMessage(
        msg.rulesetConfig
      );
      if (Object.keys(_rulesetConfig_).length > 0) {
        json["rulesetConfig"] = _rulesetConfig_;
      }
    }
    if (msg.lobbyId) {
      json["lobbyId"] = msg.lobbyId;
    }
    if (msg.allowViewOtherTables) {
      json["allowViewOtherTables"] = msg.allowViewOtherTables;
    }
    if (msg.windShuffleMode != void 0) {
      json["windShuffleMode"] = msg.windShuffleMode;
    }
    if (msg.freeParticipation) {
      json["freeParticipation"] = msg.freeParticipation;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _rulesetTitle_ = json["rulesetTitle"] ?? json["ruleset_title"];
    if (_rulesetTitle_) {
      msg.rulesetTitle = _rulesetTitle_;
    }
    const _eventTitle_ = json["eventTitle"] ?? json["event_title"];
    if (_eventTitle_) {
      msg.eventTitle = _eventTitle_;
    }
    const _eventDescription_ = json["eventDescription"] ?? json["event_description"];
    if (_eventDescription_) {
      msg.eventDescription = _eventDescription_;
    }
    const _eventStatHost_ = json["eventStatHost"] ?? json["event_stat_host"];
    if (_eventStatHost_) {
      msg.eventStatHost = _eventStatHost_;
    }
    const _useTimer_ = json["useTimer"] ?? json["use_timer"];
    if (_useTimer_) {
      msg.useTimer = _useTimer_;
    }
    const _usePenalty_ = json["usePenalty"] ?? json["use_penalty"];
    if (_usePenalty_) {
      msg.usePenalty = _usePenalty_;
    }
    const _gameDuration_ = json["gameDuration"] ?? json["game_duration"];
    if (_gameDuration_) {
      msg.gameDuration = protoscript.parseNumber(_gameDuration_);
    }
    const _timezone_ = json["timezone"];
    if (_timezone_) {
      msg.timezone = _timezone_;
    }
    const _isOnline_ = json["isOnline"] ?? json["is_online"];
    if (_isOnline_) {
      msg.isOnline = _isOnline_;
    }
    const _isTeam_ = json["isTeam"] ?? json["is_team"];
    if (_isTeam_) {
      msg.isTeam = _isTeam_;
    }
    const _autoSeating_ = json["autoSeating"] ?? json["auto_seating"];
    if (_autoSeating_) {
      msg.autoSeating = _autoSeating_;
    }
    const _syncStart_ = json["syncStart"] ?? json["sync_start"];
    if (_syncStart_) {
      msg.syncStart = _syncStart_;
    }
    const _syncEnd_ = json["syncEnd"] ?? json["sync_end"];
    if (_syncEnd_) {
      msg.syncEnd = _syncEnd_;
    }
    const _allowPlayerAppend_ = json["allowPlayerAppend"] ?? json["allow_player_append"];
    if (_allowPlayerAppend_) {
      msg.allowPlayerAppend = _allowPlayerAppend_;
    }
    const _seriesLength_ = json["seriesLength"] ?? json["series_length"];
    if (_seriesLength_) {
      msg.seriesLength = protoscript.parseNumber(_seriesLength_);
    }
    const _minGamesCount_ = json["minGamesCount"] ?? json["min_games_count"];
    if (_minGamesCount_) {
      msg.minGamesCount = protoscript.parseNumber(_minGamesCount_);
    }
    const _gamesStatus_ = json["gamesStatus"] ?? json["games_status"];
    if (_gamesStatus_) {
      msg.gamesStatus = TournamentGamesStatus._fromInt(_gamesStatus_);
    }
    const _hideResults_ = json["hideResults"] ?? json["hide_results"];
    if (_hideResults_) {
      msg.hideResults = _hideResults_;
    }
    const _hideAddReplayButton_ = json["hideAddReplayButton"] ?? json["hide_add_replay_button"];
    if (_hideAddReplayButton_) {
      msg.hideAddReplayButton = _hideAddReplayButton_;
    }
    const _isPrescripted_ = json["isPrescripted"] ?? json["is_prescripted"];
    if (_isPrescripted_) {
      msg.isPrescripted = _isPrescripted_;
    }
    const _isFinished_ = json["isFinished"] ?? json["is_finished"];
    if (_isFinished_) {
      msg.isFinished = _isFinished_;
    }
    const _rulesetConfig_ = json["rulesetConfig"] ?? json["ruleset_config"];
    if (_rulesetConfig_) {
      RulesetConfigJSON._readMessage(msg.rulesetConfig, _rulesetConfig_);
    }
    const _lobbyId_ = json["lobbyId"] ?? json["lobby_id"];
    if (_lobbyId_) {
      msg.lobbyId = protoscript.parseNumber(_lobbyId_);
    }
    const _allowViewOtherTables_ = json["allowViewOtherTables"] ?? json["allow_view_other_tables"];
    if (_allowViewOtherTables_) {
      msg.allowViewOtherTables = _allowViewOtherTables_;
    }
    const _windShuffleMode_ = json["windShuffleMode"] ?? json["wind_shuffle_mode"];
    if (_windShuffleMode_) {
      msg.windShuffleMode = WindShuffleMode._fromInt(_windShuffleMode_);
    }
    const _freeParticipation_ = json["freeParticipation"] ?? json["free_participation"];
    if (_freeParticipation_) {
      msg.freeParticipation = _freeParticipation_;
    }
    return msg;
  }
};
export const PlayerInRatingJSON = {
  /**
   * Serializes PlayerInRating to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PlayerInRatingJSON._writeMessage(msg));
  },
  /**
   * Deserializes PlayerInRating from JSON.
   */
  decode: function(json) {
    return PlayerInRatingJSON._readMessage(
      PlayerInRatingJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PlayerInRating with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      tenhouId: "",
      rating: 0,
      chips: 0,
      winnerZone: false,
      avgPlace: 0,
      avgScore: 0,
      gamesPlayed: 0,
      teamName: void 0,
      hasAvatar: false,
      lastUpdate: "",
      penaltiesAmount: 0,
      penaltiesCount: 0,
      roninId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.tenhouId) {
      json["tenhouId"] = msg.tenhouId;
    }
    if (msg.rating) {
      json["rating"] = msg.rating;
    }
    if (msg.chips) {
      json["chips"] = msg.chips;
    }
    if (msg.winnerZone) {
      json["winnerZone"] = msg.winnerZone;
    }
    if (msg.avgPlace) {
      json["avgPlace"] = msg.avgPlace;
    }
    if (msg.avgScore) {
      json["avgScore"] = msg.avgScore;
    }
    if (msg.gamesPlayed) {
      json["gamesPlayed"] = msg.gamesPlayed;
    }
    if (msg.teamName != void 0) {
      json["teamName"] = msg.teamName;
    }
    if (msg.hasAvatar) {
      json["hasAvatar"] = msg.hasAvatar;
    }
    if (msg.lastUpdate) {
      json["lastUpdate"] = msg.lastUpdate;
    }
    if (msg.penaltiesAmount) {
      json["penaltiesAmount"] = msg.penaltiesAmount;
    }
    if (msg.penaltiesCount) {
      json["penaltiesCount"] = msg.penaltiesCount;
    }
    if (msg.roninId) {
      json["roninId"] = msg.roninId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = protoscript.parseNumber(_id_);
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _tenhouId_ = json["tenhouId"] ?? json["tenhou_id"];
    if (_tenhouId_) {
      msg.tenhouId = _tenhouId_;
    }
    const _rating_ = json["rating"];
    if (_rating_) {
      msg.rating = protoscript.parseDouble(_rating_);
    }
    const _chips_ = json["chips"];
    if (_chips_) {
      msg.chips = protoscript.parseNumber(_chips_);
    }
    const _winnerZone_ = json["winnerZone"] ?? json["winner_zone"];
    if (_winnerZone_) {
      msg.winnerZone = _winnerZone_;
    }
    const _avgPlace_ = json["avgPlace"] ?? json["avg_place"];
    if (_avgPlace_) {
      msg.avgPlace = protoscript.parseDouble(_avgPlace_);
    }
    const _avgScore_ = json["avgScore"] ?? json["avg_score"];
    if (_avgScore_) {
      msg.avgScore = protoscript.parseDouble(_avgScore_);
    }
    const _gamesPlayed_ = json["gamesPlayed"] ?? json["games_played"];
    if (_gamesPlayed_) {
      msg.gamesPlayed = protoscript.parseNumber(_gamesPlayed_);
    }
    const _teamName_ = json["teamName"] ?? json["team_name"];
    if (_teamName_) {
      msg.teamName = _teamName_;
    }
    const _hasAvatar_ = json["hasAvatar"] ?? json["has_avatar"];
    if (_hasAvatar_) {
      msg.hasAvatar = _hasAvatar_;
    }
    const _lastUpdate_ = json["lastUpdate"] ?? json["last_update"];
    if (_lastUpdate_) {
      msg.lastUpdate = _lastUpdate_;
    }
    const _penaltiesAmount_ = json["penaltiesAmount"] ?? json["penalties_amount"];
    if (_penaltiesAmount_) {
      msg.penaltiesAmount = protoscript.parseDouble(_penaltiesAmount_);
    }
    const _penaltiesCount_ = json["penaltiesCount"] ?? json["penalties_count"];
    if (_penaltiesCount_) {
      msg.penaltiesCount = protoscript.parseNumber(_penaltiesCount_);
    }
    const _roninId_ = json["roninId"] ?? json["ronin_id"];
    if (_roninId_) {
      msg.roninId = _roninId_;
    }
    return msg;
  }
};
export const PlayerJSON = {
  /**
   * Serializes Player to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PlayerJSON._writeMessage(msg));
  },
  /**
   * Deserializes Player from JSON.
   */
  decode: function(json) {
    return PlayerJSON._readMessage(PlayerJSON.initialize(), JSON.parse(json));
  },
  /**
   * Initializes Player with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      tenhouId: "",
      hasAvatar: false,
      lastUpdate: "",
      roninId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.tenhouId) {
      json["tenhouId"] = msg.tenhouId;
    }
    if (msg.hasAvatar) {
      json["hasAvatar"] = msg.hasAvatar;
    }
    if (msg.lastUpdate) {
      json["lastUpdate"] = msg.lastUpdate;
    }
    if (msg.roninId) {
      json["roninId"] = msg.roninId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = protoscript.parseNumber(_id_);
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _tenhouId_ = json["tenhouId"] ?? json["tenhou_id"];
    if (_tenhouId_) {
      msg.tenhouId = _tenhouId_;
    }
    const _hasAvatar_ = json["hasAvatar"] ?? json["has_avatar"];
    if (_hasAvatar_) {
      msg.hasAvatar = _hasAvatar_;
    }
    const _lastUpdate_ = json["lastUpdate"] ?? json["last_update"];
    if (_lastUpdate_) {
      msg.lastUpdate = _lastUpdate_;
    }
    const _roninId_ = json["roninId"] ?? json["ronin_id"];
    if (_roninId_) {
      msg.roninId = _roninId_;
    }
    return msg;
  }
};
export const FinalResultOfSessionJSON = {
  /**
   * Serializes FinalResultOfSession to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(FinalResultOfSessionJSON._writeMessage(msg));
  },
  /**
   * Deserializes FinalResultOfSession from JSON.
   */
  decode: function(json) {
    return FinalResultOfSessionJSON._readMessage(
      FinalResultOfSessionJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes FinalResultOfSession with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerId: 0,
      score: 0,
      ratingDelta: 0,
      place: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.playerId) {
      json["playerId"] = msg.playerId;
    }
    if (msg.score) {
      json["score"] = msg.score;
    }
    if (msg.ratingDelta) {
      json["ratingDelta"] = msg.ratingDelta;
    }
    if (msg.place) {
      json["place"] = msg.place;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _playerId_ = json["playerId"] ?? json["player_id"];
    if (_playerId_) {
      msg.playerId = protoscript.parseNumber(_playerId_);
    }
    const _score_ = json["score"];
    if (_score_) {
      msg.score = protoscript.parseNumber(_score_);
    }
    const _ratingDelta_ = json["ratingDelta"] ?? json["rating_delta"];
    if (_ratingDelta_) {
      msg.ratingDelta = protoscript.parseDouble(_ratingDelta_);
    }
    const _place_ = json["place"];
    if (_place_) {
      msg.place = protoscript.parseNumber(_place_);
    }
    return msg;
  }
};
export const PenaltyJSON = {
  /**
   * Serializes Penalty to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PenaltyJSON._writeMessage(msg));
  },
  /**
   * Deserializes Penalty from JSON.
   */
  decode: function(json) {
    return PenaltyJSON._readMessage(PenaltyJSON.initialize(), JSON.parse(json));
  },
  /**
   * Initializes Penalty with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      who: 0,
      amount: 0,
      reason: void 0,
      assignedBy: 0,
      createdAt: "",
      isCancelled: false,
      cancellationReason: void 0,
      id: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.who) {
      json["who"] = msg.who;
    }
    if (msg.amount) {
      json["amount"] = msg.amount;
    }
    if (msg.reason != void 0) {
      json["reason"] = msg.reason;
    }
    if (msg.assignedBy) {
      json["assignedBy"] = msg.assignedBy;
    }
    if (msg.createdAt) {
      json["createdAt"] = msg.createdAt;
    }
    if (msg.isCancelled) {
      json["isCancelled"] = msg.isCancelled;
    }
    if (msg.cancellationReason != void 0) {
      json["cancellationReason"] = msg.cancellationReason;
    }
    if (msg.id) {
      json["id"] = msg.id;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _who_ = json["who"];
    if (_who_) {
      msg.who = protoscript.parseNumber(_who_);
    }
    const _amount_ = json["amount"];
    if (_amount_) {
      msg.amount = protoscript.parseNumber(_amount_);
    }
    const _reason_ = json["reason"];
    if (_reason_) {
      msg.reason = _reason_;
    }
    const _assignedBy_ = json["assignedBy"] ?? json["assigned_by"];
    if (_assignedBy_) {
      msg.assignedBy = protoscript.parseNumber(_assignedBy_);
    }
    const _createdAt_ = json["createdAt"] ?? json["created_at"];
    if (_createdAt_) {
      msg.createdAt = _createdAt_;
    }
    const _isCancelled_ = json["isCancelled"] ?? json["is_cancelled"];
    if (_isCancelled_) {
      msg.isCancelled = _isCancelled_;
    }
    const _cancellationReason_ = json["cancellationReason"] ?? json["cancellation_reason"];
    if (_cancellationReason_) {
      msg.cancellationReason = _cancellationReason_;
    }
    const _id_ = json["id"];
    if (_id_) {
      msg.id = protoscript.parseNumber(_id_);
    }
    return msg;
  }
};
export const RonResultJSON = {
  /**
   * Serializes RonResult to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(RonResultJSON._writeMessage(msg));
  },
  /**
   * Deserializes RonResult from JSON.
   */
  decode: function(json) {
    return RonResultJSON._readMessage(
      RonResultJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes RonResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      winnerId: 0,
      loserId: 0,
      paoPlayerId: 0,
      han: 0,
      fu: 0,
      yaku: [],
      riichiBets: [],
      dora: 0,
      uradora: 0,
      kandora: 0,
      kanuradora: 0,
      openHand: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.roundIndex) {
      json["roundIndex"] = msg.roundIndex;
    }
    if (msg.honba) {
      json["honba"] = msg.honba;
    }
    if (msg.winnerId) {
      json["winnerId"] = msg.winnerId;
    }
    if (msg.loserId) {
      json["loserId"] = msg.loserId;
    }
    if (msg.paoPlayerId) {
      json["paoPlayerId"] = msg.paoPlayerId;
    }
    if (msg.han) {
      json["han"] = msg.han;
    }
    if (msg.fu) {
      json["fu"] = msg.fu;
    }
    if (msg.yaku?.length) {
      json["yaku"] = msg.yaku;
    }
    if (msg.riichiBets?.length) {
      json["riichiBets"] = msg.riichiBets;
    }
    if (msg.dora) {
      json["dora"] = msg.dora;
    }
    if (msg.uradora) {
      json["uradora"] = msg.uradora;
    }
    if (msg.kandora) {
      json["kandora"] = msg.kandora;
    }
    if (msg.kanuradora) {
      json["kanuradora"] = msg.kanuradora;
    }
    if (msg.openHand) {
      json["openHand"] = msg.openHand;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _roundIndex_ = json["roundIndex"] ?? json["round_index"];
    if (_roundIndex_) {
      msg.roundIndex = protoscript.parseNumber(_roundIndex_);
    }
    const _honba_ = json["honba"];
    if (_honba_) {
      msg.honba = protoscript.parseNumber(_honba_);
    }
    const _winnerId_ = json["winnerId"] ?? json["winner_id"];
    if (_winnerId_) {
      msg.winnerId = protoscript.parseNumber(_winnerId_);
    }
    const _loserId_ = json["loserId"] ?? json["loser_id"];
    if (_loserId_) {
      msg.loserId = protoscript.parseNumber(_loserId_);
    }
    const _paoPlayerId_ = json["paoPlayerId"] ?? json["pao_player_id"];
    if (_paoPlayerId_) {
      msg.paoPlayerId = protoscript.parseNumber(_paoPlayerId_);
    }
    const _han_ = json["han"];
    if (_han_) {
      msg.han = protoscript.parseNumber(_han_);
    }
    const _fu_ = json["fu"];
    if (_fu_) {
      msg.fu = protoscript.parseNumber(_fu_);
    }
    const _yaku_ = json["yaku"];
    if (_yaku_) {
      msg.yaku = _yaku_.map(protoscript.parseNumber);
    }
    const _riichiBets_ = json["riichiBets"] ?? json["riichi_bets"];
    if (_riichiBets_) {
      msg.riichiBets = _riichiBets_.map(protoscript.parseNumber);
    }
    const _dora_ = json["dora"];
    if (_dora_) {
      msg.dora = protoscript.parseNumber(_dora_);
    }
    const _uradora_ = json["uradora"];
    if (_uradora_) {
      msg.uradora = protoscript.parseNumber(_uradora_);
    }
    const _kandora_ = json["kandora"];
    if (_kandora_) {
      msg.kandora = protoscript.parseNumber(_kandora_);
    }
    const _kanuradora_ = json["kanuradora"];
    if (_kanuradora_) {
      msg.kanuradora = protoscript.parseNumber(_kanuradora_);
    }
    const _openHand_ = json["openHand"] ?? json["open_hand"];
    if (_openHand_) {
      msg.openHand = _openHand_;
    }
    return msg;
  }
};
export const MultironWinJSON = {
  /**
   * Serializes MultironWin to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(MultironWinJSON._writeMessage(msg));
  },
  /**
   * Deserializes MultironWin from JSON.
   */
  decode: function(json) {
    return MultironWinJSON._readMessage(
      MultironWinJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes MultironWin with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      winnerId: 0,
      paoPlayerId: 0,
      han: 0,
      fu: 0,
      yaku: [],
      dora: 0,
      uradora: 0,
      kandora: 0,
      kanuradora: 0,
      openHand: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.winnerId) {
      json["winnerId"] = msg.winnerId;
    }
    if (msg.paoPlayerId) {
      json["paoPlayerId"] = msg.paoPlayerId;
    }
    if (msg.han) {
      json["han"] = msg.han;
    }
    if (msg.fu) {
      json["fu"] = msg.fu;
    }
    if (msg.yaku?.length) {
      json["yaku"] = msg.yaku;
    }
    if (msg.dora) {
      json["dora"] = msg.dora;
    }
    if (msg.uradora) {
      json["uradora"] = msg.uradora;
    }
    if (msg.kandora) {
      json["kandora"] = msg.kandora;
    }
    if (msg.kanuradora) {
      json["kanuradora"] = msg.kanuradora;
    }
    if (msg.openHand) {
      json["openHand"] = msg.openHand;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _winnerId_ = json["winnerId"] ?? json["winner_id"];
    if (_winnerId_) {
      msg.winnerId = protoscript.parseNumber(_winnerId_);
    }
    const _paoPlayerId_ = json["paoPlayerId"] ?? json["pao_player_id"];
    if (_paoPlayerId_) {
      msg.paoPlayerId = protoscript.parseNumber(_paoPlayerId_);
    }
    const _han_ = json["han"];
    if (_han_) {
      msg.han = protoscript.parseNumber(_han_);
    }
    const _fu_ = json["fu"];
    if (_fu_) {
      msg.fu = protoscript.parseNumber(_fu_);
    }
    const _yaku_ = json["yaku"];
    if (_yaku_) {
      msg.yaku = _yaku_.map(protoscript.parseNumber);
    }
    const _dora_ = json["dora"];
    if (_dora_) {
      msg.dora = protoscript.parseNumber(_dora_);
    }
    const _uradora_ = json["uradora"];
    if (_uradora_) {
      msg.uradora = protoscript.parseNumber(_uradora_);
    }
    const _kandora_ = json["kandora"];
    if (_kandora_) {
      msg.kandora = protoscript.parseNumber(_kandora_);
    }
    const _kanuradora_ = json["kanuradora"];
    if (_kanuradora_) {
      msg.kanuradora = protoscript.parseNumber(_kanuradora_);
    }
    const _openHand_ = json["openHand"] ?? json["open_hand"];
    if (_openHand_) {
      msg.openHand = _openHand_;
    }
    return msg;
  }
};
export const MultironResultJSON = {
  /**
   * Serializes MultironResult to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(MultironResultJSON._writeMessage(msg));
  },
  /**
   * Deserializes MultironResult from JSON.
   */
  decode: function(json) {
    return MultironResultJSON._readMessage(
      MultironResultJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes MultironResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      loserId: 0,
      multiRon: 0,
      wins: [],
      riichiBets: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.roundIndex) {
      json["roundIndex"] = msg.roundIndex;
    }
    if (msg.honba) {
      json["honba"] = msg.honba;
    }
    if (msg.loserId) {
      json["loserId"] = msg.loserId;
    }
    if (msg.multiRon) {
      json["multiRon"] = msg.multiRon;
    }
    if (msg.wins?.length) {
      json["wins"] = msg.wins.map(MultironWinJSON._writeMessage);
    }
    if (msg.riichiBets?.length) {
      json["riichiBets"] = msg.riichiBets;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _roundIndex_ = json["roundIndex"] ?? json["round_index"];
    if (_roundIndex_) {
      msg.roundIndex = protoscript.parseNumber(_roundIndex_);
    }
    const _honba_ = json["honba"];
    if (_honba_) {
      msg.honba = protoscript.parseNumber(_honba_);
    }
    const _loserId_ = json["loserId"] ?? json["loser_id"];
    if (_loserId_) {
      msg.loserId = protoscript.parseNumber(_loserId_);
    }
    const _multiRon_ = json["multiRon"] ?? json["multi_ron"];
    if (_multiRon_) {
      msg.multiRon = protoscript.parseNumber(_multiRon_);
    }
    const _wins_ = json["wins"];
    if (_wins_) {
      for (const item of _wins_) {
        const m = MultironWinJSON.initialize();
        MultironWinJSON._readMessage(m, item);
        msg.wins.push(m);
      }
    }
    const _riichiBets_ = json["riichiBets"] ?? json["riichi_bets"];
    if (_riichiBets_) {
      msg.riichiBets = _riichiBets_.map(protoscript.parseNumber);
    }
    return msg;
  }
};
export const TsumoResultJSON = {
  /**
   * Serializes TsumoResult to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(TsumoResultJSON._writeMessage(msg));
  },
  /**
   * Deserializes TsumoResult from JSON.
   */
  decode: function(json) {
    return TsumoResultJSON._readMessage(
      TsumoResultJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes TsumoResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      winnerId: 0,
      paoPlayerId: 0,
      han: 0,
      fu: 0,
      yaku: [],
      riichiBets: [],
      dora: 0,
      uradora: 0,
      kandora: 0,
      kanuradora: 0,
      openHand: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.roundIndex) {
      json["roundIndex"] = msg.roundIndex;
    }
    if (msg.honba) {
      json["honba"] = msg.honba;
    }
    if (msg.winnerId) {
      json["winnerId"] = msg.winnerId;
    }
    if (msg.paoPlayerId) {
      json["paoPlayerId"] = msg.paoPlayerId;
    }
    if (msg.han) {
      json["han"] = msg.han;
    }
    if (msg.fu) {
      json["fu"] = msg.fu;
    }
    if (msg.yaku?.length) {
      json["yaku"] = msg.yaku;
    }
    if (msg.riichiBets?.length) {
      json["riichiBets"] = msg.riichiBets;
    }
    if (msg.dora) {
      json["dora"] = msg.dora;
    }
    if (msg.uradora) {
      json["uradora"] = msg.uradora;
    }
    if (msg.kandora) {
      json["kandora"] = msg.kandora;
    }
    if (msg.kanuradora) {
      json["kanuradora"] = msg.kanuradora;
    }
    if (msg.openHand) {
      json["openHand"] = msg.openHand;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _roundIndex_ = json["roundIndex"] ?? json["round_index"];
    if (_roundIndex_) {
      msg.roundIndex = protoscript.parseNumber(_roundIndex_);
    }
    const _honba_ = json["honba"];
    if (_honba_) {
      msg.honba = protoscript.parseNumber(_honba_);
    }
    const _winnerId_ = json["winnerId"] ?? json["winner_id"];
    if (_winnerId_) {
      msg.winnerId = protoscript.parseNumber(_winnerId_);
    }
    const _paoPlayerId_ = json["paoPlayerId"] ?? json["pao_player_id"];
    if (_paoPlayerId_) {
      msg.paoPlayerId = protoscript.parseNumber(_paoPlayerId_);
    }
    const _han_ = json["han"];
    if (_han_) {
      msg.han = protoscript.parseNumber(_han_);
    }
    const _fu_ = json["fu"];
    if (_fu_) {
      msg.fu = protoscript.parseNumber(_fu_);
    }
    const _yaku_ = json["yaku"];
    if (_yaku_) {
      msg.yaku = _yaku_.map(protoscript.parseNumber);
    }
    const _riichiBets_ = json["riichiBets"] ?? json["riichi_bets"];
    if (_riichiBets_) {
      msg.riichiBets = _riichiBets_.map(protoscript.parseNumber);
    }
    const _dora_ = json["dora"];
    if (_dora_) {
      msg.dora = protoscript.parseNumber(_dora_);
    }
    const _uradora_ = json["uradora"];
    if (_uradora_) {
      msg.uradora = protoscript.parseNumber(_uradora_);
    }
    const _kandora_ = json["kandora"];
    if (_kandora_) {
      msg.kandora = protoscript.parseNumber(_kandora_);
    }
    const _kanuradora_ = json["kanuradora"];
    if (_kanuradora_) {
      msg.kanuradora = protoscript.parseNumber(_kanuradora_);
    }
    const _openHand_ = json["openHand"] ?? json["open_hand"];
    if (_openHand_) {
      msg.openHand = _openHand_;
    }
    return msg;
  }
};
export const DrawResultJSON = {
  /**
   * Serializes DrawResult to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(DrawResultJSON._writeMessage(msg));
  },
  /**
   * Deserializes DrawResult from JSON.
   */
  decode: function(json) {
    return DrawResultJSON._readMessage(
      DrawResultJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes DrawResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      riichiBets: [],
      tempai: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.roundIndex) {
      json["roundIndex"] = msg.roundIndex;
    }
    if (msg.honba) {
      json["honba"] = msg.honba;
    }
    if (msg.riichiBets?.length) {
      json["riichiBets"] = msg.riichiBets;
    }
    if (msg.tempai?.length) {
      json["tempai"] = msg.tempai;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _roundIndex_ = json["roundIndex"] ?? json["round_index"];
    if (_roundIndex_) {
      msg.roundIndex = protoscript.parseNumber(_roundIndex_);
    }
    const _honba_ = json["honba"];
    if (_honba_) {
      msg.honba = protoscript.parseNumber(_honba_);
    }
    const _riichiBets_ = json["riichiBets"] ?? json["riichi_bets"];
    if (_riichiBets_) {
      msg.riichiBets = _riichiBets_.map(protoscript.parseNumber);
    }
    const _tempai_ = json["tempai"];
    if (_tempai_) {
      msg.tempai = _tempai_.map(protoscript.parseNumber);
    }
    return msg;
  }
};
export const AbortResultJSON = {
  /**
   * Serializes AbortResult to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AbortResultJSON._writeMessage(msg));
  },
  /**
   * Deserializes AbortResult from JSON.
   */
  decode: function(json) {
    return AbortResultJSON._readMessage(
      AbortResultJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AbortResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      riichiBets: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.roundIndex) {
      json["roundIndex"] = msg.roundIndex;
    }
    if (msg.honba) {
      json["honba"] = msg.honba;
    }
    if (msg.riichiBets?.length) {
      json["riichiBets"] = msg.riichiBets;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _roundIndex_ = json["roundIndex"] ?? json["round_index"];
    if (_roundIndex_) {
      msg.roundIndex = protoscript.parseNumber(_roundIndex_);
    }
    const _honba_ = json["honba"];
    if (_honba_) {
      msg.honba = protoscript.parseNumber(_honba_);
    }
    const _riichiBets_ = json["riichiBets"] ?? json["riichi_bets"];
    if (_riichiBets_) {
      msg.riichiBets = _riichiBets_.map(protoscript.parseNumber);
    }
    return msg;
  }
};
export const ChomboResultJSON = {
  /**
   * Serializes ChomboResult to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(ChomboResultJSON._writeMessage(msg));
  },
  /**
   * Deserializes ChomboResult from JSON.
   */
  decode: function(json) {
    return ChomboResultJSON._readMessage(
      ChomboResultJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes ChomboResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      loserIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.roundIndex) {
      json["roundIndex"] = msg.roundIndex;
    }
    if (msg.honba) {
      json["honba"] = msg.honba;
    }
    if (msg.loserIds?.length) {
      json["loserIds"] = msg.loserIds;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _roundIndex_ = json["roundIndex"] ?? json["round_index"];
    if (_roundIndex_) {
      msg.roundIndex = protoscript.parseNumber(_roundIndex_);
    }
    const _honba_ = json["honba"];
    if (_honba_) {
      msg.honba = protoscript.parseNumber(_honba_);
    }
    const _loserIds_ = json["loserIds"] ?? json["loser_ids"];
    if (_loserIds_) {
      msg.loserIds = _loserIds_.map(protoscript.parseNumber);
    }
    return msg;
  }
};
export const NagashiResultJSON = {
  /**
   * Serializes NagashiResult to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(NagashiResultJSON._writeMessage(msg));
  },
  /**
   * Deserializes NagashiResult from JSON.
   */
  decode: function(json) {
    return NagashiResultJSON._readMessage(
      NagashiResultJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes NagashiResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      roundIndex: 0,
      honba: 0,
      riichiBets: [],
      tempai: [],
      nagashi: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.roundIndex) {
      json["roundIndex"] = msg.roundIndex;
    }
    if (msg.honba) {
      json["honba"] = msg.honba;
    }
    if (msg.riichiBets?.length) {
      json["riichiBets"] = msg.riichiBets;
    }
    if (msg.tempai?.length) {
      json["tempai"] = msg.tempai;
    }
    if (msg.nagashi?.length) {
      json["nagashi"] = msg.nagashi;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _roundIndex_ = json["roundIndex"] ?? json["round_index"];
    if (_roundIndex_) {
      msg.roundIndex = protoscript.parseNumber(_roundIndex_);
    }
    const _honba_ = json["honba"];
    if (_honba_) {
      msg.honba = protoscript.parseNumber(_honba_);
    }
    const _riichiBets_ = json["riichiBets"] ?? json["riichi_bets"];
    if (_riichiBets_) {
      msg.riichiBets = _riichiBets_.map(protoscript.parseNumber);
    }
    const _tempai_ = json["tempai"];
    if (_tempai_) {
      msg.tempai = _tempai_.map(protoscript.parseNumber);
    }
    const _nagashi_ = json["nagashi"];
    if (_nagashi_) {
      msg.nagashi = _nagashi_.map(protoscript.parseNumber);
    }
    return msg;
  }
};
export const RoundJSON = {
  /**
   * Serializes Round to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(RoundJSON._writeMessage(msg));
  },
  /**
   * Deserializes Round from JSON.
   */
  decode: function(json) {
    return RoundJSON._readMessage(RoundJSON.initialize(), JSON.parse(json));
  },
  /**
   * Initializes Round with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ron: void 0,
      tsumo: void 0,
      multiron: void 0,
      draw: void 0,
      abort: void 0,
      chombo: void 0,
      nagashi: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ron != void 0) {
      const _ron_ = RonResultJSON._writeMessage(msg.ron);
      json["ron"] = _ron_;
    }
    if (msg.tsumo != void 0) {
      const _tsumo_ = TsumoResultJSON._writeMessage(msg.tsumo);
      json["tsumo"] = _tsumo_;
    }
    if (msg.multiron != void 0) {
      const _multiron_ = MultironResultJSON._writeMessage(msg.multiron);
      json["multiron"] = _multiron_;
    }
    if (msg.draw != void 0) {
      const _draw_ = DrawResultJSON._writeMessage(msg.draw);
      json["draw"] = _draw_;
    }
    if (msg.abort != void 0) {
      const _abort_ = AbortResultJSON._writeMessage(msg.abort);
      json["abort"] = _abort_;
    }
    if (msg.chombo != void 0) {
      const _chombo_ = ChomboResultJSON._writeMessage(msg.chombo);
      json["chombo"] = _chombo_;
    }
    if (msg.nagashi != void 0) {
      const _nagashi_ = NagashiResultJSON._writeMessage(msg.nagashi);
      json["nagashi"] = _nagashi_;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ron_ = json["ron"];
    if (_ron_) {
      msg.ron = RonResultJSON.initialize();
      RonResultJSON._readMessage(msg.ron, _ron_);
    }
    const _tsumo_ = json["tsumo"];
    if (_tsumo_) {
      msg.tsumo = TsumoResultJSON.initialize();
      TsumoResultJSON._readMessage(msg.tsumo, _tsumo_);
    }
    const _multiron_ = json["multiron"];
    if (_multiron_) {
      msg.multiron = MultironResultJSON.initialize();
      MultironResultJSON._readMessage(msg.multiron, _multiron_);
    }
    const _draw_ = json["draw"];
    if (_draw_) {
      msg.draw = DrawResultJSON.initialize();
      DrawResultJSON._readMessage(msg.draw, _draw_);
    }
    const _abort_ = json["abort"];
    if (_abort_) {
      msg.abort = AbortResultJSON.initialize();
      AbortResultJSON._readMessage(msg.abort, _abort_);
    }
    const _chombo_ = json["chombo"];
    if (_chombo_) {
      msg.chombo = ChomboResultJSON.initialize();
      ChomboResultJSON._readMessage(msg.chombo, _chombo_);
    }
    const _nagashi_ = json["nagashi"];
    if (_nagashi_) {
      msg.nagashi = NagashiResultJSON.initialize();
      NagashiResultJSON._readMessage(msg.nagashi, _nagashi_);
    }
    return msg;
  }
};
export const GameResultJSON = {
  /**
   * Serializes GameResult to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(GameResultJSON._writeMessage(msg));
  },
  /**
   * Deserializes GameResult from JSON.
   */
  decode: function(json) {
    return GameResultJSON._readMessage(
      GameResultJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes GameResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      sessionHash: "",
      date: void 0,
      replayLink: "",
      finalResults: [],
      rounds: [],
      players: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.sessionHash) {
      json["sessionHash"] = msg.sessionHash;
    }
    if (msg.date != void 0) {
      json["date"] = msg.date;
    }
    if (msg.replayLink) {
      json["replayLink"] = msg.replayLink;
    }
    if (msg.finalResults?.length) {
      json["finalResults"] = msg.finalResults.map(
        FinalResultOfSessionJSON._writeMessage
      );
    }
    if (msg.rounds?.length) {
      json["rounds"] = msg.rounds.map(RoundJSON._writeMessage);
    }
    if (msg.players?.length) {
      json["players"] = msg.players.map(PersonExJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _sessionHash_ = json["sessionHash"] ?? json["session_hash"];
    if (_sessionHash_) {
      msg.sessionHash = _sessionHash_;
    }
    const _date_ = json["date"];
    if (_date_) {
      msg.date = _date_;
    }
    const _replayLink_ = json["replayLink"] ?? json["replay_link"];
    if (_replayLink_) {
      msg.replayLink = _replayLink_;
    }
    const _finalResults_ = json["finalResults"] ?? json["final_results"];
    if (_finalResults_) {
      for (const item of _finalResults_) {
        const m = FinalResultOfSessionJSON.initialize();
        FinalResultOfSessionJSON._readMessage(m, item);
        msg.finalResults.push(m);
      }
    }
    const _rounds_ = json["rounds"];
    if (_rounds_) {
      for (const item of _rounds_) {
        const m = RoundJSON.initialize();
        RoundJSON._readMessage(m, item);
        msg.rounds.push(m);
      }
    }
    const _players_ = json["players"];
    if (_players_) {
      for (const item of _players_) {
        const m = PersonExJSON.initialize();
        PersonExJSON._readMessage(m, item);
        msg.players.push(m);
      }
    }
    return msg;
  }
};
export const PlayerPlaceInSeriesJSON = {
  /**
   * Serializes PlayerPlaceInSeries to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PlayerPlaceInSeriesJSON._writeMessage(msg));
  },
  /**
   * Deserializes PlayerPlaceInSeries from JSON.
   */
  decode: function(json) {
    return PlayerPlaceInSeriesJSON._readMessage(
      PlayerPlaceInSeriesJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PlayerPlaceInSeries with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      sessionHash: "",
      place: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.sessionHash) {
      json["sessionHash"] = msg.sessionHash;
    }
    if (msg.place) {
      json["place"] = msg.place;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _sessionHash_ = json["sessionHash"] ?? json["session_hash"];
    if (_sessionHash_) {
      msg.sessionHash = _sessionHash_;
    }
    const _place_ = json["place"];
    if (_place_) {
      msg.place = protoscript.parseNumber(_place_);
    }
    return msg;
  }
};
export const SeriesResultJSON = {
  /**
   * Serializes SeriesResult to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(SeriesResultJSON._writeMessage(msg));
  },
  /**
   * Deserializes SeriesResult from JSON.
   */
  decode: function(json) {
    return SeriesResultJSON._readMessage(
      SeriesResultJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes SeriesResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      player: PlayerJSON.initialize(),
      bestSeries: [],
      bestSeriesScores: 0,
      bestSeriesPlaces: 0,
      bestSeriesAvgPlace: "",
      currentSeries: [],
      currentSeriesScores: 0,
      currentSeriesPlaces: 0,
      currentSeriesAvgPlace: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.player) {
      const _player_ = PlayerJSON._writeMessage(msg.player);
      if (Object.keys(_player_).length > 0) {
        json["player"] = _player_;
      }
    }
    if (msg.bestSeries?.length) {
      json["bestSeries"] = msg.bestSeries.map(
        PlayerPlaceInSeriesJSON._writeMessage
      );
    }
    if (msg.bestSeriesScores) {
      json["bestSeriesScores"] = msg.bestSeriesScores;
    }
    if (msg.bestSeriesPlaces) {
      json["bestSeriesPlaces"] = msg.bestSeriesPlaces;
    }
    if (msg.bestSeriesAvgPlace) {
      json["bestSeriesAvgPlace"] = msg.bestSeriesAvgPlace;
    }
    if (msg.currentSeries?.length) {
      json["currentSeries"] = msg.currentSeries.map(
        PlayerPlaceInSeriesJSON._writeMessage
      );
    }
    if (msg.currentSeriesScores) {
      json["currentSeriesScores"] = msg.currentSeriesScores;
    }
    if (msg.currentSeriesPlaces) {
      json["currentSeriesPlaces"] = msg.currentSeriesPlaces;
    }
    if (msg.currentSeriesAvgPlace) {
      json["currentSeriesAvgPlace"] = msg.currentSeriesAvgPlace;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _player_ = json["player"];
    if (_player_) {
      PlayerJSON._readMessage(msg.player, _player_);
    }
    const _bestSeries_ = json["bestSeries"] ?? json["best_series"];
    if (_bestSeries_) {
      for (const item of _bestSeries_) {
        const m = PlayerPlaceInSeriesJSON.initialize();
        PlayerPlaceInSeriesJSON._readMessage(m, item);
        msg.bestSeries.push(m);
      }
    }
    const _bestSeriesScores_ = json["bestSeriesScores"] ?? json["best_series_scores"];
    if (_bestSeriesScores_) {
      msg.bestSeriesScores = protoscript.parseDouble(_bestSeriesScores_);
    }
    const _bestSeriesPlaces_ = json["bestSeriesPlaces"] ?? json["best_series_places"];
    if (_bestSeriesPlaces_) {
      msg.bestSeriesPlaces = protoscript.parseNumber(_bestSeriesPlaces_);
    }
    const _bestSeriesAvgPlace_ = json["bestSeriesAvgPlace"] ?? json["best_series_avg_place"];
    if (_bestSeriesAvgPlace_) {
      msg.bestSeriesAvgPlace = _bestSeriesAvgPlace_;
    }
    const _currentSeries_ = json["currentSeries"] ?? json["current_series"];
    if (_currentSeries_) {
      for (const item of _currentSeries_) {
        const m = PlayerPlaceInSeriesJSON.initialize();
        PlayerPlaceInSeriesJSON._readMessage(m, item);
        msg.currentSeries.push(m);
      }
    }
    const _currentSeriesScores_ = json["currentSeriesScores"] ?? json["current_series_scores"];
    if (_currentSeriesScores_) {
      msg.currentSeriesScores = protoscript.parseDouble(_currentSeriesScores_);
    }
    const _currentSeriesPlaces_ = json["currentSeriesPlaces"] ?? json["current_series_places"];
    if (_currentSeriesPlaces_) {
      msg.currentSeriesPlaces = protoscript.parseNumber(_currentSeriesPlaces_);
    }
    const _currentSeriesAvgPlace_ = json["currentSeriesAvgPlace"] ?? json["current_series_avg_place"];
    if (_currentSeriesAvgPlace_) {
      msg.currentSeriesAvgPlace = _currentSeriesAvgPlace_;
    }
    return msg;
  }
};
export const ReplacementPlayerJSON = {
  /**
   * Serializes ReplacementPlayer to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(ReplacementPlayerJSON._writeMessage(msg));
  },
  /**
   * Deserializes ReplacementPlayer from JSON.
   */
  decode: function(json) {
    return ReplacementPlayerJSON._readMessage(
      ReplacementPlayerJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes ReplacementPlayer with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      hasAvatar: false,
      lastUpdate: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.hasAvatar) {
      json["hasAvatar"] = msg.hasAvatar;
    }
    if (msg.lastUpdate) {
      json["lastUpdate"] = msg.lastUpdate;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = protoscript.parseNumber(_id_);
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _hasAvatar_ = json["hasAvatar"] ?? json["has_avatar"];
    if (_hasAvatar_) {
      msg.hasAvatar = _hasAvatar_;
    }
    const _lastUpdate_ = json["lastUpdate"] ?? json["last_update"];
    if (_lastUpdate_) {
      msg.lastUpdate = _lastUpdate_;
    }
    return msg;
  }
};
export const PlayerInSessionJSON = {
  /**
   * Serializes PlayerInSession to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PlayerInSessionJSON._writeMessage(msg));
  },
  /**
   * Deserializes PlayerInSession from JSON.
   */
  decode: function(json) {
    return PlayerInSessionJSON._readMessage(
      PlayerInSessionJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PlayerInSession with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      score: 0,
      replacedBy: void 0,
      ratingDelta: 0,
      hasAvatar: false,
      lastUpdate: "",
      yakitori: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.score) {
      json["score"] = msg.score;
    }
    if (msg.replacedBy != void 0) {
      const _replacedBy_ = ReplacementPlayerJSON._writeMessage(msg.replacedBy);
      json["replacedBy"] = _replacedBy_;
    }
    if (msg.ratingDelta) {
      json["ratingDelta"] = msg.ratingDelta;
    }
    if (msg.hasAvatar) {
      json["hasAvatar"] = msg.hasAvatar;
    }
    if (msg.lastUpdate) {
      json["lastUpdate"] = msg.lastUpdate;
    }
    if (msg.yakitori) {
      json["yakitori"] = msg.yakitori;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = protoscript.parseNumber(_id_);
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _score_ = json["score"];
    if (_score_) {
      msg.score = protoscript.parseNumber(_score_);
    }
    const _replacedBy_ = json["replacedBy"] ?? json["replaced_by"];
    if (_replacedBy_) {
      msg.replacedBy = ReplacementPlayerJSON.initialize();
      ReplacementPlayerJSON._readMessage(msg.replacedBy, _replacedBy_);
    }
    const _ratingDelta_ = json["ratingDelta"] ?? json["rating_delta"];
    if (_ratingDelta_) {
      msg.ratingDelta = protoscript.parseDouble(_ratingDelta_);
    }
    const _hasAvatar_ = json["hasAvatar"] ?? json["has_avatar"];
    if (_hasAvatar_) {
      msg.hasAvatar = _hasAvatar_;
    }
    const _lastUpdate_ = json["lastUpdate"] ?? json["last_update"];
    if (_lastUpdate_) {
      msg.lastUpdate = _lastUpdate_;
    }
    const _yakitori_ = json["yakitori"];
    if (_yakitori_) {
      msg.yakitori = _yakitori_;
    }
    return msg;
  }
};
export const RegisteredPlayerJSON = {
  /**
   * Serializes RegisteredPlayer to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(RegisteredPlayerJSON._writeMessage(msg));
  },
  /**
   * Deserializes RegisteredPlayer from JSON.
   */
  decode: function(json) {
    return RegisteredPlayerJSON._readMessage(
      RegisteredPlayerJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes RegisteredPlayer with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      localId: void 0,
      teamName: void 0,
      tenhouId: void 0,
      ignoreSeating: false,
      replacedBy: void 0,
      hasAvatar: false,
      lastUpdate: "",
      majsoulId: void 0,
      majsoulNickname: void 0,
      roninId: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.localId != void 0) {
      json["localId"] = msg.localId;
    }
    if (msg.teamName != void 0) {
      json["teamName"] = msg.teamName;
    }
    if (msg.tenhouId != void 0) {
      json["tenhouId"] = msg.tenhouId;
    }
    if (msg.ignoreSeating) {
      json["ignoreSeating"] = msg.ignoreSeating;
    }
    if (msg.replacedBy != void 0) {
      const _replacedBy_ = ReplacementPlayerJSON._writeMessage(msg.replacedBy);
      json["replacedBy"] = _replacedBy_;
    }
    if (msg.hasAvatar) {
      json["hasAvatar"] = msg.hasAvatar;
    }
    if (msg.lastUpdate) {
      json["lastUpdate"] = msg.lastUpdate;
    }
    if (msg.majsoulId != void 0) {
      json["majsoulId"] = msg.majsoulId;
    }
    if (msg.majsoulNickname != void 0) {
      json["majsoulNickname"] = msg.majsoulNickname;
    }
    if (msg.roninId != void 0) {
      json["roninId"] = msg.roninId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = protoscript.parseNumber(_id_);
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _localId_ = json["localId"] ?? json["local_id"];
    if (_localId_) {
      msg.localId = protoscript.parseNumber(_localId_);
    }
    const _teamName_ = json["teamName"] ?? json["team_name"];
    if (_teamName_) {
      msg.teamName = _teamName_;
    }
    const _tenhouId_ = json["tenhouId"] ?? json["tenhou_id"];
    if (_tenhouId_) {
      msg.tenhouId = _tenhouId_;
    }
    const _ignoreSeating_ = json["ignoreSeating"] ?? json["ignore_seating"];
    if (_ignoreSeating_) {
      msg.ignoreSeating = _ignoreSeating_;
    }
    const _replacedBy_ = json["replacedBy"] ?? json["replaced_by"];
    if (_replacedBy_) {
      msg.replacedBy = ReplacementPlayerJSON.initialize();
      ReplacementPlayerJSON._readMessage(msg.replacedBy, _replacedBy_);
    }
    const _hasAvatar_ = json["hasAvatar"] ?? json["has_avatar"];
    if (_hasAvatar_) {
      msg.hasAvatar = _hasAvatar_;
    }
    const _lastUpdate_ = json["lastUpdate"] ?? json["last_update"];
    if (_lastUpdate_) {
      msg.lastUpdate = _lastUpdate_;
    }
    const _majsoulId_ = json["majsoulId"] ?? json["majsoul_id"];
    if (_majsoulId_) {
      msg.majsoulId = protoscript.parseNumber(_majsoulId_);
    }
    const _majsoulNickname_ = json["majsoulNickname"] ?? json["majsoul_nickname"];
    if (_majsoulNickname_) {
      msg.majsoulNickname = _majsoulNickname_;
    }
    const _roninId_ = json["roninId"] ?? json["ronin_id"];
    if (_roninId_) {
      msg.roninId = _roninId_;
    }
    return msg;
  }
};
export const SessionHistoryResultJSON = {
  /**
   * Serializes SessionHistoryResult to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(SessionHistoryResultJSON._writeMessage(msg));
  },
  /**
   * Deserializes SessionHistoryResult from JSON.
   */
  decode: function(json) {
    return SessionHistoryResultJSON._readMessage(
      SessionHistoryResultJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes SessionHistoryResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      sessionHash: "",
      eventId: 0,
      playerId: 0,
      score: 0,
      ratingDelta: 0,
      place: 0,
      title: "",
      hasAvatar: false,
      lastUpdate: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.sessionHash) {
      json["sessionHash"] = msg.sessionHash;
    }
    if (msg.eventId) {
      json["eventId"] = msg.eventId;
    }
    if (msg.playerId) {
      json["playerId"] = msg.playerId;
    }
    if (msg.score) {
      json["score"] = msg.score;
    }
    if (msg.ratingDelta) {
      json["ratingDelta"] = msg.ratingDelta;
    }
    if (msg.place) {
      json["place"] = msg.place;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.hasAvatar) {
      json["hasAvatar"] = msg.hasAvatar;
    }
    if (msg.lastUpdate) {
      json["lastUpdate"] = msg.lastUpdate;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _sessionHash_ = json["sessionHash"] ?? json["session_hash"];
    if (_sessionHash_) {
      msg.sessionHash = _sessionHash_;
    }
    const _eventId_ = json["eventId"] ?? json["event_id"];
    if (_eventId_) {
      msg.eventId = protoscript.parseNumber(_eventId_);
    }
    const _playerId_ = json["playerId"] ?? json["player_id"];
    if (_playerId_) {
      msg.playerId = protoscript.parseNumber(_playerId_);
    }
    const _score_ = json["score"];
    if (_score_) {
      msg.score = protoscript.parseNumber(_score_);
    }
    const _ratingDelta_ = json["ratingDelta"] ?? json["rating_delta"];
    if (_ratingDelta_) {
      msg.ratingDelta = protoscript.parseDouble(_ratingDelta_);
    }
    const _place_ = json["place"];
    if (_place_) {
      msg.place = protoscript.parseNumber(_place_);
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _hasAvatar_ = json["hasAvatar"] ?? json["has_avatar"];
    if (_hasAvatar_) {
      msg.hasAvatar = _hasAvatar_;
    }
    const _lastUpdate_ = json["lastUpdate"] ?? json["last_update"];
    if (_lastUpdate_) {
      msg.lastUpdate = _lastUpdate_;
    }
    return msg;
  }
};
export const SessionHistoryResultTableJSON = {
  /**
   * Serializes SessionHistoryResultTable to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(SessionHistoryResultTableJSON._writeMessage(msg));
  },
  /**
   * Deserializes SessionHistoryResultTable from JSON.
   */
  decode: function(json) {
    return SessionHistoryResultTableJSON._readMessage(
      SessionHistoryResultTableJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes SessionHistoryResultTable with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      tables: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.tables?.length) {
      json["tables"] = msg.tables.map(SessionHistoryResultJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _tables_ = json["tables"];
    if (_tables_) {
      for (const item of _tables_) {
        const m = SessionHistoryResultJSON.initialize();
        SessionHistoryResultJSON._readMessage(m, item);
        msg.tables.push(m);
      }
    }
    return msg;
  }
};
export const PlacesSummaryItemJSON = {
  /**
   * Serializes PlacesSummaryItem to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PlacesSummaryItemJSON._writeMessage(msg));
  },
  /**
   * Deserializes PlacesSummaryItem from JSON.
   */
  decode: function(json) {
    return PlacesSummaryItemJSON._readMessage(
      PlacesSummaryItemJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PlacesSummaryItem with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      place: 0,
      count: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.place) {
      json["place"] = msg.place;
    }
    if (msg.count) {
      json["count"] = msg.count;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _place_ = json["place"];
    if (_place_) {
      msg.place = protoscript.parseNumber(_place_);
    }
    const _count_ = json["count"];
    if (_count_) {
      msg.count = protoscript.parseNumber(_count_);
    }
    return msg;
  }
};
export const PlayerWinSummaryJSON = {
  /**
   * Serializes PlayerWinSummary to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PlayerWinSummaryJSON._writeMessage(msg));
  },
  /**
   * Deserializes PlayerWinSummary from JSON.
   */
  decode: function(json) {
    return PlayerWinSummaryJSON._readMessage(
      PlayerWinSummaryJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PlayerWinSummary with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ron: 0,
      tsumo: 0,
      chombo: 0,
      feed: 0,
      tsumofeed: 0,
      winsWithOpen: 0,
      winsWithRiichi: 0,
      winsWithDama: 0,
      unforcedFeedToOpen: 0,
      unforcedFeedToRiichi: 0,
      unforcedFeedToDama: 0,
      draw: 0,
      drawTempai: 0,
      pointsWon: 0,
      pointsLostRon: 0,
      pointsLostTsumo: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ron) {
      json["ron"] = msg.ron;
    }
    if (msg.tsumo) {
      json["tsumo"] = msg.tsumo;
    }
    if (msg.chombo) {
      json["chombo"] = msg.chombo;
    }
    if (msg.feed) {
      json["feed"] = msg.feed;
    }
    if (msg.tsumofeed) {
      json["tsumofeed"] = msg.tsumofeed;
    }
    if (msg.winsWithOpen) {
      json["winsWithOpen"] = msg.winsWithOpen;
    }
    if (msg.winsWithRiichi) {
      json["winsWithRiichi"] = msg.winsWithRiichi;
    }
    if (msg.winsWithDama) {
      json["winsWithDama"] = msg.winsWithDama;
    }
    if (msg.unforcedFeedToOpen) {
      json["unforcedFeedToOpen"] = msg.unforcedFeedToOpen;
    }
    if (msg.unforcedFeedToRiichi) {
      json["unforcedFeedToRiichi"] = msg.unforcedFeedToRiichi;
    }
    if (msg.unforcedFeedToDama) {
      json["unforcedFeedToDama"] = msg.unforcedFeedToDama;
    }
    if (msg.draw) {
      json["draw"] = msg.draw;
    }
    if (msg.drawTempai) {
      json["drawTempai"] = msg.drawTempai;
    }
    if (msg.pointsWon) {
      json["pointsWon"] = msg.pointsWon;
    }
    if (msg.pointsLostRon) {
      json["pointsLostRon"] = msg.pointsLostRon;
    }
    if (msg.pointsLostTsumo) {
      json["pointsLostTsumo"] = msg.pointsLostTsumo;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ron_ = json["ron"];
    if (_ron_) {
      msg.ron = protoscript.parseNumber(_ron_);
    }
    const _tsumo_ = json["tsumo"];
    if (_tsumo_) {
      msg.tsumo = protoscript.parseNumber(_tsumo_);
    }
    const _chombo_ = json["chombo"];
    if (_chombo_) {
      msg.chombo = protoscript.parseNumber(_chombo_);
    }
    const _feed_ = json["feed"];
    if (_feed_) {
      msg.feed = protoscript.parseNumber(_feed_);
    }
    const _tsumofeed_ = json["tsumofeed"];
    if (_tsumofeed_) {
      msg.tsumofeed = protoscript.parseNumber(_tsumofeed_);
    }
    const _winsWithOpen_ = json["winsWithOpen"] ?? json["wins_with_open"];
    if (_winsWithOpen_) {
      msg.winsWithOpen = protoscript.parseNumber(_winsWithOpen_);
    }
    const _winsWithRiichi_ = json["winsWithRiichi"] ?? json["wins_with_riichi"];
    if (_winsWithRiichi_) {
      msg.winsWithRiichi = protoscript.parseNumber(_winsWithRiichi_);
    }
    const _winsWithDama_ = json["winsWithDama"] ?? json["wins_with_dama"];
    if (_winsWithDama_) {
      msg.winsWithDama = protoscript.parseNumber(_winsWithDama_);
    }
    const _unforcedFeedToOpen_ = json["unforcedFeedToOpen"] ?? json["unforced_feed_to_open"];
    if (_unforcedFeedToOpen_) {
      msg.unforcedFeedToOpen = protoscript.parseNumber(_unforcedFeedToOpen_);
    }
    const _unforcedFeedToRiichi_ = json["unforcedFeedToRiichi"] ?? json["unforced_feed_to_riichi"];
    if (_unforcedFeedToRiichi_) {
      msg.unforcedFeedToRiichi = protoscript.parseNumber(
        _unforcedFeedToRiichi_
      );
    }
    const _unforcedFeedToDama_ = json["unforcedFeedToDama"] ?? json["unforced_feed_to_dama"];
    if (_unforcedFeedToDama_) {
      msg.unforcedFeedToDama = protoscript.parseNumber(_unforcedFeedToDama_);
    }
    const _draw_ = json["draw"];
    if (_draw_) {
      msg.draw = protoscript.parseNumber(_draw_);
    }
    const _drawTempai_ = json["drawTempai"] ?? json["draw_tempai"];
    if (_drawTempai_) {
      msg.drawTempai = protoscript.parseNumber(_drawTempai_);
    }
    const _pointsWon_ = json["pointsWon"] ?? json["points_won"];
    if (_pointsWon_) {
      msg.pointsWon = protoscript.parseNumber(_pointsWon_);
    }
    const _pointsLostRon_ = json["pointsLostRon"] ?? json["points_lost_ron"];
    if (_pointsLostRon_) {
      msg.pointsLostRon = protoscript.parseNumber(_pointsLostRon_);
    }
    const _pointsLostTsumo_ = json["pointsLostTsumo"] ?? json["points_lost_tsumo"];
    if (_pointsLostTsumo_) {
      msg.pointsLostTsumo = protoscript.parseNumber(_pointsLostTsumo_);
    }
    return msg;
  }
};
export const HandValueStatJSON = {
  /**
   * Serializes HandValueStat to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(HandValueStatJSON._writeMessage(msg));
  },
  /**
   * Deserializes HandValueStat from JSON.
   */
  decode: function(json) {
    return HandValueStatJSON._readMessage(
      HandValueStatJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes HandValueStat with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      hanCount: 0,
      count: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.hanCount) {
      json["hanCount"] = msg.hanCount;
    }
    if (msg.count) {
      json["count"] = msg.count;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _hanCount_ = json["hanCount"] ?? json["han_count"];
    if (_hanCount_) {
      msg.hanCount = protoscript.parseNumber(_hanCount_);
    }
    const _count_ = json["count"];
    if (_count_) {
      msg.count = protoscript.parseNumber(_count_);
    }
    return msg;
  }
};
export const YakuStatJSON = {
  /**
   * Serializes YakuStat to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(YakuStatJSON._writeMessage(msg));
  },
  /**
   * Deserializes YakuStat from JSON.
   */
  decode: function(json) {
    return YakuStatJSON._readMessage(
      YakuStatJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes YakuStat with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      yakuId: 0,
      count: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.yakuId) {
      json["yakuId"] = msg.yakuId;
    }
    if (msg.count) {
      json["count"] = msg.count;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _yakuId_ = json["yakuId"] ?? json["yaku_id"];
    if (_yakuId_) {
      msg.yakuId = protoscript.parseNumber(_yakuId_);
    }
    const _count_ = json["count"];
    if (_count_) {
      msg.count = protoscript.parseNumber(_count_);
    }
    return msg;
  }
};
export const RiichiSummaryJSON = {
  /**
   * Serializes RiichiSummary to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(RiichiSummaryJSON._writeMessage(msg));
  },
  /**
   * Deserializes RiichiSummary from JSON.
   */
  decode: function(json) {
    return RiichiSummaryJSON._readMessage(
      RiichiSummaryJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes RiichiSummary with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      riichiWon: 0,
      riichiLost: 0,
      feedUnderRiichi: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.riichiWon) {
      json["riichiWon"] = msg.riichiWon;
    }
    if (msg.riichiLost) {
      json["riichiLost"] = msg.riichiLost;
    }
    if (msg.feedUnderRiichi) {
      json["feedUnderRiichi"] = msg.feedUnderRiichi;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _riichiWon_ = json["riichiWon"] ?? json["riichi_won"];
    if (_riichiWon_) {
      msg.riichiWon = protoscript.parseNumber(_riichiWon_);
    }
    const _riichiLost_ = json["riichiLost"] ?? json["riichi_lost"];
    if (_riichiLost_) {
      msg.riichiLost = protoscript.parseNumber(_riichiLost_);
    }
    const _feedUnderRiichi_ = json["feedUnderRiichi"] ?? json["feed_under_riichi"];
    if (_feedUnderRiichi_) {
      msg.feedUnderRiichi = protoscript.parseNumber(_feedUnderRiichi_);
    }
    return msg;
  }
};
export const DoraSummaryJSON = {
  /**
   * Serializes DoraSummary to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(DoraSummaryJSON._writeMessage(msg));
  },
  /**
   * Deserializes DoraSummary from JSON.
   */
  decode: function(json) {
    return DoraSummaryJSON._readMessage(
      DoraSummaryJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes DoraSummary with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      count: 0,
      average: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.count) {
      json["count"] = msg.count;
    }
    if (msg.average) {
      json["average"] = msg.average;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _count_ = json["count"];
    if (_count_) {
      msg.count = protoscript.parseNumber(_count_);
    }
    const _average_ = json["average"];
    if (_average_) {
      msg.average = protoscript.parseDouble(_average_);
    }
    return msg;
  }
};
export const IntermediateResultOfSessionJSON = {
  /**
   * Serializes IntermediateResultOfSession to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(IntermediateResultOfSessionJSON._writeMessage(msg));
  },
  /**
   * Deserializes IntermediateResultOfSession from JSON.
   */
  decode: function(json) {
    return IntermediateResultOfSessionJSON._readMessage(
      IntermediateResultOfSessionJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes IntermediateResultOfSession with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerId: 0,
      score: 0,
      chomboCount: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.playerId) {
      json["playerId"] = msg.playerId;
    }
    if (msg.score) {
      json["score"] = msg.score;
    }
    if (msg.chomboCount) {
      json["chomboCount"] = msg.chomboCount;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _playerId_ = json["playerId"] ?? json["player_id"];
    if (_playerId_) {
      msg.playerId = protoscript.parseNumber(_playerId_);
    }
    const _score_ = json["score"];
    if (_score_) {
      msg.score = protoscript.parseNumber(_score_);
    }
    const _chomboCount_ = json["chomboCount"] ?? json["chombo_count"];
    if (_chomboCount_) {
      msg.chomboCount = protoscript.parseNumber(_chomboCount_);
    }
    return msg;
  }
};
export const PaymentLogItemJSON = {
  /**
   * Serializes PaymentLogItem to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PaymentLogItemJSON._writeMessage(msg));
  },
  /**
   * Deserializes PaymentLogItem from JSON.
   */
  decode: function(json) {
    return PaymentLogItemJSON._readMessage(
      PaymentLogItemJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PaymentLogItem with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      from: void 0,
      to: void 0,
      amount: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.from != void 0) {
      json["from"] = msg.from;
    }
    if (msg.to != void 0) {
      json["to"] = msg.to;
    }
    if (msg.amount) {
      json["amount"] = msg.amount;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _from_ = json["from"];
    if (_from_) {
      msg.from = protoscript.parseNumber(_from_);
    }
    const _to_ = json["to"];
    if (_to_) {
      msg.to = protoscript.parseNumber(_to_);
    }
    const _amount_ = json["amount"];
    if (_amount_) {
      msg.amount = protoscript.parseNumber(_amount_);
    }
    return msg;
  }
};
export const PaymentLogJSON = {
  /**
   * Serializes PaymentLog to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PaymentLogJSON._writeMessage(msg));
  },
  /**
   * Deserializes PaymentLog from JSON.
   */
  decode: function(json) {
    return PaymentLogJSON._readMessage(
      PaymentLogJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PaymentLog with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      direct: [],
      riichi: [],
      honba: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.direct?.length) {
      json["direct"] = msg.direct.map(PaymentLogItemJSON._writeMessage);
    }
    if (msg.riichi?.length) {
      json["riichi"] = msg.riichi.map(PaymentLogItemJSON._writeMessage);
    }
    if (msg.honba?.length) {
      json["honba"] = msg.honba.map(PaymentLogItemJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _direct_ = json["direct"];
    if (_direct_) {
      for (const item of _direct_) {
        const m = PaymentLogItemJSON.initialize();
        PaymentLogItemJSON._readMessage(m, item);
        msg.direct.push(m);
      }
    }
    const _riichi_ = json["riichi"];
    if (_riichi_) {
      for (const item of _riichi_) {
        const m = PaymentLogItemJSON.initialize();
        PaymentLogItemJSON._readMessage(m, item);
        msg.riichi.push(m);
      }
    }
    const _honba_ = json["honba"];
    if (_honba_) {
      for (const item of _honba_) {
        const m = PaymentLogItemJSON.initialize();
        PaymentLogItemJSON._readMessage(m, item);
        msg.honba.push(m);
      }
    }
    return msg;
  }
};
export const RoundStateJSON = {
  /**
   * Serializes RoundState to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(RoundStateJSON._writeMessage(msg));
  },
  /**
   * Deserializes RoundState from JSON.
   */
  decode: function(json) {
    return RoundStateJSON._readMessage(
      RoundStateJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes RoundState with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      sessionHash: "",
      dealer: 0,
      roundIndex: 0,
      riichi: 0,
      honba: 0,
      riichiIds: [],
      scores: [],
      scoresDelta: [],
      payments: PaymentLogJSON.initialize(),
      round: RoundJSON.initialize(),
      outcome: RoundOutcome._fromInt(0),
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.sessionHash) {
      json["sessionHash"] = msg.sessionHash;
    }
    if (msg.dealer) {
      json["dealer"] = msg.dealer;
    }
    if (msg.roundIndex) {
      json["roundIndex"] = msg.roundIndex;
    }
    if (msg.riichi) {
      json["riichi"] = msg.riichi;
    }
    if (msg.honba) {
      json["honba"] = msg.honba;
    }
    if (msg.riichiIds?.length) {
      json["riichiIds"] = msg.riichiIds;
    }
    if (msg.scores?.length) {
      json["scores"] = msg.scores.map(
        IntermediateResultOfSessionJSON._writeMessage
      );
    }
    if (msg.scoresDelta?.length) {
      json["scoresDelta"] = msg.scoresDelta.map(
        IntermediateResultOfSessionJSON._writeMessage
      );
    }
    if (msg.payments) {
      const _payments_ = PaymentLogJSON._writeMessage(msg.payments);
      if (Object.keys(_payments_).length > 0) {
        json["payments"] = _payments_;
      }
    }
    if (msg.round) {
      const _round_ = RoundJSON._writeMessage(msg.round);
      if (Object.keys(_round_).length > 0) {
        json["round"] = _round_;
      }
    }
    if (msg.outcome && RoundOutcomeJSON._toInt(msg.outcome)) {
      json["outcome"] = msg.outcome;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _sessionHash_ = json["sessionHash"] ?? json["session_hash"];
    if (_sessionHash_) {
      msg.sessionHash = _sessionHash_;
    }
    const _dealer_ = json["dealer"];
    if (_dealer_) {
      msg.dealer = protoscript.parseNumber(_dealer_);
    }
    const _roundIndex_ = json["roundIndex"] ?? json["round_index"];
    if (_roundIndex_) {
      msg.roundIndex = protoscript.parseNumber(_roundIndex_);
    }
    const _riichi_ = json["riichi"];
    if (_riichi_) {
      msg.riichi = protoscript.parseNumber(_riichi_);
    }
    const _honba_ = json["honba"];
    if (_honba_) {
      msg.honba = protoscript.parseNumber(_honba_);
    }
    const _riichiIds_ = json["riichiIds"] ?? json["riichi_ids"];
    if (_riichiIds_) {
      msg.riichiIds = _riichiIds_.map(protoscript.parseNumber);
    }
    const _scores_ = json["scores"];
    if (_scores_) {
      for (const item of _scores_) {
        const m = IntermediateResultOfSessionJSON.initialize();
        IntermediateResultOfSessionJSON._readMessage(m, item);
        msg.scores.push(m);
      }
    }
    const _scoresDelta_ = json["scoresDelta"] ?? json["scores_delta"];
    if (_scoresDelta_) {
      for (const item of _scoresDelta_) {
        const m = IntermediateResultOfSessionJSON.initialize();
        IntermediateResultOfSessionJSON._readMessage(m, item);
        msg.scoresDelta.push(m);
      }
    }
    const _payments_ = json["payments"];
    if (_payments_) {
      PaymentLogJSON._readMessage(msg.payments, _payments_);
    }
    const _round_ = json["round"];
    if (_round_) {
      RoundJSON._readMessage(msg.round, _round_);
    }
    const _outcome_ = json["outcome"];
    if (_outcome_) {
      msg.outcome = RoundOutcome._fromInt(_outcome_);
    }
    return msg;
  }
};
export const EventDataJSON = {
  /**
   * Serializes EventData to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(EventDataJSON._writeMessage(msg));
  },
  /**
   * Deserializes EventData from JSON.
   */
  decode: function(json) {
    return EventDataJSON._readMessage(
      EventDataJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes EventData with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      type: void 0,
      title: "",
      description: "",
      duration: 0,
      timezone: "",
      lobbyId: 0,
      seriesLength: 0,
      minGames: 0,
      isTeam: false,
      isPrescripted: false,
      rulesetConfig: RulesetConfigJSON.initialize(),
      isListed: false,
      isRatingShown: false,
      achievementsShown: false,
      allowViewOtherTables: false,
      platformId: PlatformType._fromInt(0),
      allowManualAddReplay: false,
      windShuffleMode: void 0,
      requestId: void 0,
      spectatorDelaySeconds: void 0,
      freeParticipation: void 0,
      tournamentPrizes: void 0,
      allowPlayerAppend: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.type != void 0) {
      json["type"] = msg.type;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.description) {
      json["description"] = msg.description;
    }
    if (msg.duration) {
      json["duration"] = msg.duration;
    }
    if (msg.timezone) {
      json["timezone"] = msg.timezone;
    }
    if (msg.lobbyId) {
      json["lobbyId"] = msg.lobbyId;
    }
    if (msg.seriesLength) {
      json["seriesLength"] = msg.seriesLength;
    }
    if (msg.minGames) {
      json["minGames"] = msg.minGames;
    }
    if (msg.isTeam) {
      json["isTeam"] = msg.isTeam;
    }
    if (msg.isPrescripted) {
      json["isPrescripted"] = msg.isPrescripted;
    }
    if (msg.rulesetConfig) {
      const _rulesetConfig_ = RulesetConfigJSON._writeMessage(
        msg.rulesetConfig
      );
      if (Object.keys(_rulesetConfig_).length > 0) {
        json["rulesetConfig"] = _rulesetConfig_;
      }
    }
    if (msg.isListed) {
      json["isListed"] = msg.isListed;
    }
    if (msg.isRatingShown) {
      json["isRatingShown"] = msg.isRatingShown;
    }
    if (msg.achievementsShown) {
      json["achievementsShown"] = msg.achievementsShown;
    }
    if (msg.allowViewOtherTables) {
      json["allowViewOtherTables"] = msg.allowViewOtherTables;
    }
    if (msg.platformId && PlatformTypeJSON._toInt(msg.platformId)) {
      json["platformId"] = msg.platformId;
    }
    if (msg.allowManualAddReplay) {
      json["allowManualAddReplay"] = msg.allowManualAddReplay;
    }
    if (msg.windShuffleMode != void 0) {
      json["windShuffleMode"] = msg.windShuffleMode;
    }
    if (msg.requestId != void 0) {
      json["requestId"] = msg.requestId;
    }
    if (msg.spectatorDelaySeconds != void 0) {
      json["spectatorDelaySeconds"] = msg.spectatorDelaySeconds;
    }
    if (msg.freeParticipation != void 0) {
      json["freeParticipation"] = msg.freeParticipation;
    }
    if (msg.tournamentPrizes != void 0) {
      const _tournamentPrizes_ = TournamentPrizesJSON._writeMessage(
        msg.tournamentPrizes
      );
      json["tournamentPrizes"] = _tournamentPrizes_;
    }
    if (msg.allowPlayerAppend != void 0) {
      json["allowPlayerAppend"] = msg.allowPlayerAppend;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _type_ = json["type"];
    if (_type_) {
      msg.type = EventType._fromInt(_type_);
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _description_ = json["description"];
    if (_description_) {
      msg.description = _description_;
    }
    const _duration_ = json["duration"];
    if (_duration_) {
      msg.duration = protoscript.parseNumber(_duration_);
    }
    const _timezone_ = json["timezone"];
    if (_timezone_) {
      msg.timezone = _timezone_;
    }
    const _lobbyId_ = json["lobbyId"] ?? json["lobby_id"];
    if (_lobbyId_) {
      msg.lobbyId = protoscript.parseNumber(_lobbyId_);
    }
    const _seriesLength_ = json["seriesLength"] ?? json["series_length"];
    if (_seriesLength_) {
      msg.seriesLength = protoscript.parseNumber(_seriesLength_);
    }
    const _minGames_ = json["minGames"] ?? json["min_games"];
    if (_minGames_) {
      msg.minGames = protoscript.parseNumber(_minGames_);
    }
    const _isTeam_ = json["isTeam"] ?? json["is_team"];
    if (_isTeam_) {
      msg.isTeam = _isTeam_;
    }
    const _isPrescripted_ = json["isPrescripted"] ?? json["is_prescripted"];
    if (_isPrescripted_) {
      msg.isPrescripted = _isPrescripted_;
    }
    const _rulesetConfig_ = json["rulesetConfig"] ?? json["ruleset_config"];
    if (_rulesetConfig_) {
      RulesetConfigJSON._readMessage(msg.rulesetConfig, _rulesetConfig_);
    }
    const _isListed_ = json["isListed"] ?? json["is_listed"];
    if (_isListed_) {
      msg.isListed = _isListed_;
    }
    const _isRatingShown_ = json["isRatingShown"] ?? json["is_rating_shown"];
    if (_isRatingShown_) {
      msg.isRatingShown = _isRatingShown_;
    }
    const _achievementsShown_ = json["achievementsShown"] ?? json["achievements_shown"];
    if (_achievementsShown_) {
      msg.achievementsShown = _achievementsShown_;
    }
    const _allowViewOtherTables_ = json["allowViewOtherTables"] ?? json["allow_view_other_tables"];
    if (_allowViewOtherTables_) {
      msg.allowViewOtherTables = _allowViewOtherTables_;
    }
    const _platformId_ = json["platformId"] ?? json["platform_id"];
    if (_platformId_) {
      msg.platformId = PlatformType._fromInt(_platformId_);
    }
    const _allowManualAddReplay_ = json["allowManualAddReplay"] ?? json["allow_manual_add_replay"];
    if (_allowManualAddReplay_) {
      msg.allowManualAddReplay = _allowManualAddReplay_;
    }
    const _windShuffleMode_ = json["windShuffleMode"] ?? json["wind_shuffle_mode"];
    if (_windShuffleMode_) {
      msg.windShuffleMode = WindShuffleMode._fromInt(_windShuffleMode_);
    }
    const _requestId_ = json["requestId"] ?? json["request_id"];
    if (_requestId_) {
      msg.requestId = _requestId_;
    }
    const _spectatorDelaySeconds_ = json["spectatorDelaySeconds"] ?? json["spectator_delay_seconds"];
    if (_spectatorDelaySeconds_) {
      msg.spectatorDelaySeconds = protoscript.parseNumber(
        _spectatorDelaySeconds_
      );
    }
    const _freeParticipation_ = json["freeParticipation"] ?? json["free_participation"];
    if (_freeParticipation_) {
      msg.freeParticipation = _freeParticipation_;
    }
    const _tournamentPrizes_ = json["tournamentPrizes"] ?? json["tournament_prizes"];
    if (_tournamentPrizes_) {
      msg.tournamentPrizes = TournamentPrizesJSON.initialize();
      TournamentPrizesJSON._readMessage(
        msg.tournamentPrizes,
        _tournamentPrizes_
      );
    }
    const _allowPlayerAppend_ = json["allowPlayerAppend"] ?? json["allow_player_append"];
    if (_allowPlayerAppend_) {
      msg.allowPlayerAppend = _allowPlayerAppend_;
    }
    return msg;
  }
};
export const TournamentPrizeJSON = {
  /**
   * Serializes TournamentPrize to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(TournamentPrizeJSON._writeMessage(msg));
  },
  /**
   * Deserializes TournamentPrize from JSON.
   */
  decode: function(json) {
    return TournamentPrizeJSON._readMessage(
      TournamentPrizeJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes TournamentPrize with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      coins: 0,
      gems: 0,
      silverTickets: 0,
      goldTickets: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.coins) {
      json["coins"] = msg.coins;
    }
    if (msg.gems) {
      json["gems"] = msg.gems;
    }
    if (msg.silverTickets) {
      json["silverTickets"] = msg.silverTickets;
    }
    if (msg.goldTickets) {
      json["goldTickets"] = msg.goldTickets;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _coins_ = json["coins"];
    if (_coins_) {
      msg.coins = protoscript.parseNumber(_coins_);
    }
    const _gems_ = json["gems"];
    if (_gems_) {
      msg.gems = protoscript.parseNumber(_gems_);
    }
    const _silverTickets_ = json["silverTickets"] ?? json["silver_tickets"];
    if (_silverTickets_) {
      msg.silverTickets = protoscript.parseNumber(_silverTickets_);
    }
    const _goldTickets_ = json["goldTickets"] ?? json["gold_tickets"];
    if (_goldTickets_) {
      msg.goldTickets = protoscript.parseNumber(_goldTickets_);
    }
    return msg;
  }
};
export const TournamentPrizesJSON = {
  /**
   * Serializes TournamentPrizes to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(TournamentPrizesJSON._writeMessage(msg));
  },
  /**
   * Deserializes TournamentPrizes from JSON.
   */
  decode: function(json) {
    return TournamentPrizesJSON._readMessage(
      TournamentPrizesJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes TournamentPrizes with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      places: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.places?.length) {
      json["places"] = msg.places.map(TournamentPrizeJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _places_ = json["places"];
    if (_places_) {
      for (const item of _places_) {
        const m = TournamentPrizeJSON.initialize();
        TournamentPrizeJSON._readMessage(m, item);
        msg.places.push(m);
      }
    }
    return msg;
  }
};
export const TableStateJSON = {
  /**
   * Serializes TableState to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(TableStateJSON._writeMessage(msg));
  },
  /**
   * Deserializes TableState from JSON.
   */
  decode: function(json) {
    return TableStateJSON._readMessage(
      TableStateJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes TableState with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      status: SessionStatus._fromInt(0),
      mayDefinalize: false,
      sessionHash: "",
      tableIndex: void 0,
      lastRound: void 0,
      currentRoundIndex: 0,
      scores: [],
      players: [],
      extraTime: void 0,
      currentHonbaCount: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.status && SessionStatusJSON._toInt(msg.status)) {
      json["status"] = msg.status;
    }
    if (msg.mayDefinalize) {
      json["mayDefinalize"] = msg.mayDefinalize;
    }
    if (msg.sessionHash) {
      json["sessionHash"] = msg.sessionHash;
    }
    if (msg.tableIndex != void 0) {
      json["tableIndex"] = msg.tableIndex;
    }
    if (msg.lastRound != void 0) {
      const _lastRound_ = RoundJSON._writeMessage(msg.lastRound);
      json["lastRound"] = _lastRound_;
    }
    if (msg.currentRoundIndex) {
      json["currentRoundIndex"] = msg.currentRoundIndex;
    }
    if (msg.scores?.length) {
      json["scores"] = msg.scores.map(
        IntermediateResultOfSessionJSON._writeMessage
      );
    }
    if (msg.players?.length) {
      json["players"] = msg.players.map(RegisteredPlayerJSON._writeMessage);
    }
    if (msg.extraTime != void 0) {
      json["extraTime"] = msg.extraTime;
    }
    if (msg.currentHonbaCount != void 0) {
      json["currentHonbaCount"] = msg.currentHonbaCount;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _status_ = json["status"];
    if (_status_) {
      msg.status = SessionStatus._fromInt(_status_);
    }
    const _mayDefinalize_ = json["mayDefinalize"] ?? json["may_definalize"];
    if (_mayDefinalize_) {
      msg.mayDefinalize = _mayDefinalize_;
    }
    const _sessionHash_ = json["sessionHash"] ?? json["session_hash"];
    if (_sessionHash_) {
      msg.sessionHash = _sessionHash_;
    }
    const _tableIndex_ = json["tableIndex"] ?? json["table_index"];
    if (_tableIndex_) {
      msg.tableIndex = protoscript.parseNumber(_tableIndex_);
    }
    const _lastRound_ = json["lastRound"] ?? json["last_round"];
    if (_lastRound_) {
      msg.lastRound = RoundJSON.initialize();
      RoundJSON._readMessage(msg.lastRound, _lastRound_);
    }
    const _currentRoundIndex_ = json["currentRoundIndex"] ?? json["current_round_index"];
    if (_currentRoundIndex_) {
      msg.currentRoundIndex = protoscript.parseNumber(_currentRoundIndex_);
    }
    const _scores_ = json["scores"];
    if (_scores_) {
      for (const item of _scores_) {
        const m = IntermediateResultOfSessionJSON.initialize();
        IntermediateResultOfSessionJSON._readMessage(m, item);
        msg.scores.push(m);
      }
    }
    const _players_ = json["players"];
    if (_players_) {
      for (const item of _players_) {
        const m = RegisteredPlayerJSON.initialize();
        RegisteredPlayerJSON._readMessage(m, item);
        msg.players.push(m);
      }
    }
    const _extraTime_ = json["extraTime"] ?? json["extra_time"];
    if (_extraTime_) {
      msg.extraTime = protoscript.parseNumber(_extraTime_);
    }
    const _currentHonbaCount_ = json["currentHonbaCount"] ?? json["current_honba_count"];
    if (_currentHonbaCount_) {
      msg.currentHonbaCount = protoscript.parseNumber(_currentHonbaCount_);
    }
    return msg;
  }
};
export const AchievementJSON = {
  /**
   * Serializes Achievement to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AchievementJSON._writeMessage(msg));
  },
  /**
   * Deserializes Achievement from JSON.
   */
  decode: function(json) {
    return AchievementJSON._readMessage(
      AchievementJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes Achievement with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      achievementId: "",
      achievementData: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.achievementId) {
      json["achievementId"] = msg.achievementId;
    }
    if (msg.achievementData) {
      json["achievementData"] = msg.achievementData;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _achievementId_ = json["achievementId"] ?? json["achievement_id"];
    if (_achievementId_) {
      msg.achievementId = _achievementId_;
    }
    const _achievementData_ = json["achievementData"] ?? json["achievement_data"];
    if (_achievementData_) {
      msg.achievementData = _achievementData_;
    }
    return msg;
  }
};
export const LocalIdMappingJSON = {
  /**
   * Serializes LocalIdMapping to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(LocalIdMappingJSON._writeMessage(msg));
  },
  /**
   * Deserializes LocalIdMapping from JSON.
   */
  decode: function(json) {
    return LocalIdMappingJSON._readMessage(
      LocalIdMappingJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes LocalIdMapping with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerId: 0,
      localId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.playerId) {
      json["playerId"] = msg.playerId;
    }
    if (msg.localId) {
      json["localId"] = msg.localId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _playerId_ = json["playerId"] ?? json["player_id"];
    if (_playerId_) {
      msg.playerId = protoscript.parseNumber(_playerId_);
    }
    const _localId_ = json["localId"] ?? json["local_id"];
    if (_localId_) {
      msg.localId = protoscript.parseNumber(_localId_);
    }
    return msg;
  }
};
export const TeamMappingJSON = {
  /**
   * Serializes TeamMapping to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(TeamMappingJSON._writeMessage(msg));
  },
  /**
   * Deserializes TeamMapping from JSON.
   */
  decode: function(json) {
    return TeamMappingJSON._readMessage(
      TeamMappingJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes TeamMapping with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerId: 0,
      teamName: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.playerId) {
      json["playerId"] = msg.playerId;
    }
    if (msg.teamName) {
      json["teamName"] = msg.teamName;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _playerId_ = json["playerId"] ?? json["player_id"];
    if (_playerId_) {
      msg.playerId = protoscript.parseNumber(_playerId_);
    }
    const _teamName_ = json["teamName"] ?? json["team_name"];
    if (_teamName_) {
      msg.teamName = _teamName_;
    }
    return msg;
  }
};
export const PlayerSeatingJSON = {
  /**
   * Serializes PlayerSeating to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PlayerSeatingJSON._writeMessage(msg));
  },
  /**
   * Deserializes PlayerSeating from JSON.
   */
  decode: function(json) {
    return PlayerSeatingJSON._readMessage(
      PlayerSeatingJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PlayerSeating with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      order: 0,
      playerId: 0,
      sessionId: 0,
      tableIndex: 0,
      rating: 0,
      playerTitle: "",
      hasAvatar: false,
      lastUpdate: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.order) {
      json["order"] = msg.order;
    }
    if (msg.playerId) {
      json["playerId"] = msg.playerId;
    }
    if (msg.sessionId) {
      json["sessionId"] = msg.sessionId;
    }
    if (msg.tableIndex) {
      json["tableIndex"] = msg.tableIndex;
    }
    if (msg.rating) {
      json["rating"] = msg.rating;
    }
    if (msg.playerTitle) {
      json["playerTitle"] = msg.playerTitle;
    }
    if (msg.hasAvatar) {
      json["hasAvatar"] = msg.hasAvatar;
    }
    if (msg.lastUpdate) {
      json["lastUpdate"] = msg.lastUpdate;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _order_ = json["order"];
    if (_order_) {
      msg.order = protoscript.parseNumber(_order_);
    }
    const _playerId_ = json["playerId"] ?? json["player_id"];
    if (_playerId_) {
      msg.playerId = protoscript.parseNumber(_playerId_);
    }
    const _sessionId_ = json["sessionId"] ?? json["session_id"];
    if (_sessionId_) {
      msg.sessionId = protoscript.parseNumber(_sessionId_);
    }
    const _tableIndex_ = json["tableIndex"] ?? json["table_index"];
    if (_tableIndex_) {
      msg.tableIndex = protoscript.parseNumber(_tableIndex_);
    }
    const _rating_ = json["rating"];
    if (_rating_) {
      msg.rating = protoscript.parseDouble(_rating_);
    }
    const _playerTitle_ = json["playerTitle"] ?? json["player_title"];
    if (_playerTitle_) {
      msg.playerTitle = _playerTitle_;
    }
    const _hasAvatar_ = json["hasAvatar"] ?? json["has_avatar"];
    if (_hasAvatar_) {
      msg.hasAvatar = _hasAvatar_;
    }
    const _lastUpdate_ = json["lastUpdate"] ?? json["last_update"];
    if (_lastUpdate_) {
      msg.lastUpdate = _lastUpdate_;
    }
    return msg;
  }
};
export const PlayerSeatingSwissJSON = {
  /**
   * Serializes PlayerSeatingSwiss to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PlayerSeatingSwissJSON._writeMessage(msg));
  },
  /**
   * Deserializes PlayerSeatingSwiss from JSON.
   */
  decode: function(json) {
    return PlayerSeatingSwissJSON._readMessage(
      PlayerSeatingSwissJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PlayerSeatingSwiss with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.playerId) {
      json["playerId"] = msg.playerId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _playerId_ = json["playerId"] ?? json["player_id"];
    if (_playerId_) {
      msg.playerId = protoscript.parseNumber(_playerId_);
    }
    return msg;
  }
};
export const TableItemSwissJSON = {
  /**
   * Serializes TableItemSwiss to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(TableItemSwissJSON._writeMessage(msg));
  },
  /**
   * Deserializes TableItemSwiss from JSON.
   */
  decode: function(json) {
    return TableItemSwissJSON._readMessage(
      TableItemSwissJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes TableItemSwiss with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      players: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.players?.length) {
      json["players"] = msg.players.map(PlayerSeatingSwissJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _players_ = json["players"];
    if (_players_) {
      for (const item of _players_) {
        const m = PlayerSeatingSwissJSON.initialize();
        PlayerSeatingSwissJSON._readMessage(m, item);
        msg.players.push(m);
      }
    }
    return msg;
  }
};
export const PrescriptedTableJSON = {
  /**
   * Serializes PrescriptedTable to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PrescriptedTableJSON._writeMessage(msg));
  },
  /**
   * Deserializes PrescriptedTable from JSON.
   */
  decode: function(json) {
    return PrescriptedTableJSON._readMessage(
      PrescriptedTableJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PrescriptedTable with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      players: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.players?.length) {
      json["players"] = msg.players.map(RegisteredPlayerJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _players_ = json["players"];
    if (_players_) {
      for (const item of _players_) {
        const m = RegisteredPlayerJSON.initialize();
        RegisteredPlayerJSON._readMessage(m, item);
        msg.players.push(m);
      }
    }
    return msg;
  }
};
export const ChomboJSON = {
  /**
   * Serializes Chombo to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(ChomboJSON._writeMessage(msg));
  },
  /**
   * Deserializes Chombo from JSON.
   */
  decode: function(json) {
    return ChomboJSON._readMessage(ChomboJSON.initialize(), JSON.parse(json));
  },
  /**
   * Initializes Chombo with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerId: 0,
      amount: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.playerId) {
      json["playerId"] = msg.playerId;
    }
    if (msg.amount) {
      json["amount"] = msg.amount;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _playerId_ = json["playerId"] ?? json["player_id"];
    if (_playerId_) {
      msg.playerId = protoscript.parseNumber(_playerId_);
    }
    const _amount_ = json["amount"];
    if (_amount_) {
      msg.amount = protoscript.parseDouble(_amount_);
    }
    return msg;
  }
};
export const SessionStateJSON = {
  /**
   * Serializes SessionState to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(SessionStateJSON._writeMessage(msg));
  },
  /**
   * Deserializes SessionState from JSON.
   */
  decode: function(json) {
    return SessionStateJSON._readMessage(
      SessionStateJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes SessionState with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      dealer: 0,
      roundIndex: 0,
      riichiCount: 0,
      honbaCount: 0,
      scores: [],
      finished: false,
      lastHandStarted: false,
      chombo: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.dealer) {
      json["dealer"] = msg.dealer;
    }
    if (msg.roundIndex) {
      json["roundIndex"] = msg.roundIndex;
    }
    if (msg.riichiCount) {
      json["riichiCount"] = msg.riichiCount;
    }
    if (msg.honbaCount) {
      json["honbaCount"] = msg.honbaCount;
    }
    if (msg.scores?.length) {
      json["scores"] = msg.scores.map(
        IntermediateResultOfSessionJSON._writeMessage
      );
    }
    if (msg.finished) {
      json["finished"] = msg.finished;
    }
    if (msg.lastHandStarted) {
      json["lastHandStarted"] = msg.lastHandStarted;
    }
    if (msg.chombo?.length) {
      json["chombo"] = msg.chombo.map(ChomboJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _dealer_ = json["dealer"];
    if (_dealer_) {
      msg.dealer = protoscript.parseNumber(_dealer_);
    }
    const _roundIndex_ = json["roundIndex"] ?? json["round_index"];
    if (_roundIndex_) {
      msg.roundIndex = protoscript.parseNumber(_roundIndex_);
    }
    const _riichiCount_ = json["riichiCount"] ?? json["riichi_count"];
    if (_riichiCount_) {
      msg.riichiCount = protoscript.parseNumber(_riichiCount_);
    }
    const _honbaCount_ = json["honbaCount"] ?? json["honba_count"];
    if (_honbaCount_) {
      msg.honbaCount = protoscript.parseNumber(_honbaCount_);
    }
    const _scores_ = json["scores"];
    if (_scores_) {
      for (const item of _scores_) {
        const m = IntermediateResultOfSessionJSON.initialize();
        IntermediateResultOfSessionJSON._readMessage(m, item);
        msg.scores.push(m);
      }
    }
    const _finished_ = json["finished"];
    if (_finished_) {
      msg.finished = _finished_;
    }
    const _lastHandStarted_ = json["lastHandStarted"] ?? json["last_hand_started"];
    if (_lastHandStarted_) {
      msg.lastHandStarted = _lastHandStarted_;
    }
    const _chombo_ = json["chombo"];
    if (_chombo_) {
      for (const item of _chombo_) {
        const m = ChomboJSON.initialize();
        ChomboJSON._readMessage(m, item);
        msg.chombo.push(m);
      }
    }
    return msg;
  }
};
export const UmaJSON = {
  /**
   * Serializes Uma to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(UmaJSON._writeMessage(msg));
  },
  /**
   * Deserializes Uma from JSON.
   */
  decode: function(json) {
    return UmaJSON._readMessage(UmaJSON.initialize(), JSON.parse(json));
  },
  /**
   * Initializes Uma with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      place1: 0,
      place2: 0,
      place3: 0,
      place4: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.place1) {
      json["place1"] = msg.place1;
    }
    if (msg.place2) {
      json["place2"] = msg.place2;
    }
    if (msg.place3) {
      json["place3"] = msg.place3;
    }
    if (msg.place4) {
      json["place4"] = msg.place4;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _place1_ = json["place1"];
    if (_place1_) {
      msg.place1 = protoscript.parseNumber(_place1_);
    }
    const _place2_ = json["place2"];
    if (_place2_) {
      msg.place2 = protoscript.parseNumber(_place2_);
    }
    const _place3_ = json["place3"];
    if (_place3_) {
      msg.place3 = protoscript.parseNumber(_place3_);
    }
    const _place4_ = json["place4"];
    if (_place4_) {
      msg.place4 = protoscript.parseNumber(_place4_);
    }
    return msg;
  }
};
export const ComplexUmaJSON = {
  /**
   * Serializes ComplexUma to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(ComplexUmaJSON._writeMessage(msg));
  },
  /**
   * Deserializes ComplexUma from JSON.
   */
  decode: function(json) {
    return ComplexUmaJSON._readMessage(
      ComplexUmaJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes ComplexUma with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      neg1: UmaJSON.initialize(),
      neg3: UmaJSON.initialize(),
      otherwise: UmaJSON.initialize(),
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.neg1) {
      const _neg1_ = UmaJSON._writeMessage(msg.neg1);
      if (Object.keys(_neg1_).length > 0) {
        json["neg1"] = _neg1_;
      }
    }
    if (msg.neg3) {
      const _neg3_ = UmaJSON._writeMessage(msg.neg3);
      if (Object.keys(_neg3_).length > 0) {
        json["neg3"] = _neg3_;
      }
    }
    if (msg.otherwise) {
      const _otherwise_ = UmaJSON._writeMessage(msg.otherwise);
      if (Object.keys(_otherwise_).length > 0) {
        json["otherwise"] = _otherwise_;
      }
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _neg1_ = json["neg1"];
    if (_neg1_) {
      UmaJSON._readMessage(msg.neg1, _neg1_);
    }
    const _neg3_ = json["neg3"];
    if (_neg3_) {
      UmaJSON._readMessage(msg.neg3, _neg3_);
    }
    const _otherwise_ = json["otherwise"];
    if (_otherwise_) {
      UmaJSON._readMessage(msg.otherwise, _otherwise_);
    }
    return msg;
  }
};
export const RulesetConfigJSON = {
  /**
   * Serializes RulesetConfig to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(RulesetConfigJSON._writeMessage(msg));
  },
  /**
   * Deserializes RulesetConfig from JSON.
   */
  decode: function(json) {
    return RulesetConfigJSON._readMessage(
      RulesetConfigJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes RulesetConfig with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      complexUma: ComplexUmaJSON.initialize(),
      endingPolicy: EndingPolicy._fromInt(0),
      uma: UmaJSON.initialize(),
      umaType: UmaType._fromInt(0),
      doubleronHonbaAtamahane: false,
      doubleronRiichiAtamahane: false,
      equalizeUma: false,
      extraChomboPayments: false,
      playAdditionalRounds: false,
      riichiGoesToWinner: false,
      tonpuusen: false,
      withAbortives: false,
      withAtamahane: false,
      withTobi: false,
      withKazoe: false,
      withKiriageMangan: false,
      withKuitan: false,
      withLeadingDealerGameOver: false,
      withMultiYakumans: false,
      withNagashiMangan: false,
      withWinningDealerHonbaSkipped: false,
      chipsValue: 0,
      chomboAmount: 0,
      gameExpirationTime: 0,
      goalPoints: 0,
      maxPenalty: 0,
      minPenalty: 0,
      oka: 0,
      penaltyStep: 0,
      replacementPlayerFixedPoints: 0,
      replacementPlayerOverrideUma: 0,
      startPoints: 0,
      startRating: 0,
      allowedYaku: [],
      yakuWithPao: [],
      withYakitori: false,
      yakitoriPenalty: 0,
      doubleYakuman: [],
      useAggregatedYakuhai: false,
      withSanma: false,
      sanmaDrawPayments: 0,
      sanmaChomboPayments: 0,
      chomboCountsAsHand: false,
      honbaValuePerPlayer: 0,
      allowTripleRonWithAbortives: false,
      withAkadora: false,
      turnDuration: TurnDuration._fromInt(0),
      disableDoraHighlights: void 0,
      disableWaitPopups: void 0,
      delayedKanDora: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.complexUma) {
      const _complexUma_ = ComplexUmaJSON._writeMessage(msg.complexUma);
      if (Object.keys(_complexUma_).length > 0) {
        json["complexUma"] = _complexUma_;
      }
    }
    if (msg.endingPolicy && EndingPolicyJSON._toInt(msg.endingPolicy)) {
      json["endingPolicy"] = msg.endingPolicy;
    }
    if (msg.uma) {
      const _uma_ = UmaJSON._writeMessage(msg.uma);
      if (Object.keys(_uma_).length > 0) {
        json["uma"] = _uma_;
      }
    }
    if (msg.umaType && UmaTypeJSON._toInt(msg.umaType)) {
      json["umaType"] = msg.umaType;
    }
    if (msg.doubleronHonbaAtamahane) {
      json["doubleronHonbaAtamahane"] = msg.doubleronHonbaAtamahane;
    }
    if (msg.doubleronRiichiAtamahane) {
      json["doubleronRiichiAtamahane"] = msg.doubleronRiichiAtamahane;
    }
    if (msg.equalizeUma) {
      json["equalizeUma"] = msg.equalizeUma;
    }
    if (msg.extraChomboPayments) {
      json["extraChomboPayments"] = msg.extraChomboPayments;
    }
    if (msg.playAdditionalRounds) {
      json["playAdditionalRounds"] = msg.playAdditionalRounds;
    }
    if (msg.riichiGoesToWinner) {
      json["riichiGoesToWinner"] = msg.riichiGoesToWinner;
    }
    if (msg.tonpuusen) {
      json["tonpuusen"] = msg.tonpuusen;
    }
    if (msg.withAbortives) {
      json["withAbortives"] = msg.withAbortives;
    }
    if (msg.withAtamahane) {
      json["withAtamahane"] = msg.withAtamahane;
    }
    if (msg.withTobi) {
      json["withTobi"] = msg.withTobi;
    }
    if (msg.withKazoe) {
      json["withKazoe"] = msg.withKazoe;
    }
    if (msg.withKiriageMangan) {
      json["withKiriageMangan"] = msg.withKiriageMangan;
    }
    if (msg.withKuitan) {
      json["withKuitan"] = msg.withKuitan;
    }
    if (msg.withLeadingDealerGameOver) {
      json["withLeadingDealerGameOver"] = msg.withLeadingDealerGameOver;
    }
    if (msg.withMultiYakumans) {
      json["withMultiYakumans"] = msg.withMultiYakumans;
    }
    if (msg.withNagashiMangan) {
      json["withNagashiMangan"] = msg.withNagashiMangan;
    }
    if (msg.withWinningDealerHonbaSkipped) {
      json["withWinningDealerHonbaSkipped"] = msg.withWinningDealerHonbaSkipped;
    }
    if (msg.chipsValue) {
      json["chipsValue"] = msg.chipsValue;
    }
    if (msg.chomboAmount) {
      json["chomboAmount"] = msg.chomboAmount;
    }
    if (msg.gameExpirationTime) {
      json["gameExpirationTime"] = msg.gameExpirationTime;
    }
    if (msg.goalPoints) {
      json["goalPoints"] = msg.goalPoints;
    }
    if (msg.maxPenalty) {
      json["maxPenalty"] = msg.maxPenalty;
    }
    if (msg.minPenalty) {
      json["minPenalty"] = msg.minPenalty;
    }
    if (msg.oka) {
      json["oka"] = msg.oka;
    }
    if (msg.penaltyStep) {
      json["penaltyStep"] = msg.penaltyStep;
    }
    if (msg.replacementPlayerFixedPoints) {
      json["replacementPlayerFixedPoints"] = msg.replacementPlayerFixedPoints;
    }
    if (msg.replacementPlayerOverrideUma) {
      json["replacementPlayerOverrideUma"] = msg.replacementPlayerOverrideUma;
    }
    if (msg.startPoints) {
      json["startPoints"] = msg.startPoints;
    }
    if (msg.startRating) {
      json["startRating"] = msg.startRating;
    }
    if (msg.allowedYaku?.length) {
      json["allowedYaku"] = msg.allowedYaku;
    }
    if (msg.yakuWithPao?.length) {
      json["yakuWithPao"] = msg.yakuWithPao;
    }
    if (msg.withYakitori) {
      json["withYakitori"] = msg.withYakitori;
    }
    if (msg.yakitoriPenalty) {
      json["yakitoriPenalty"] = msg.yakitoriPenalty;
    }
    if (msg.doubleYakuman?.length) {
      json["doubleYakuman"] = msg.doubleYakuman;
    }
    if (msg.useAggregatedYakuhai) {
      json["useAggregatedYakuhai"] = msg.useAggregatedYakuhai;
    }
    if (msg.withSanma) {
      json["withSanma"] = msg.withSanma;
    }
    if (msg.sanmaDrawPayments) {
      json["sanmaDrawPayments"] = msg.sanmaDrawPayments;
    }
    if (msg.sanmaChomboPayments) {
      json["sanmaChomboPayments"] = msg.sanmaChomboPayments;
    }
    if (msg.chomboCountsAsHand) {
      json["chomboCountsAsHand"] = msg.chomboCountsAsHand;
    }
    if (msg.honbaValuePerPlayer) {
      json["honbaValuePerPlayer"] = msg.honbaValuePerPlayer;
    }
    if (msg.allowTripleRonWithAbortives) {
      json["allowTripleRonWithAbortives"] = msg.allowTripleRonWithAbortives;
    }
    if (msg.withAkadora) {
      json["withAkadora"] = msg.withAkadora;
    }
    if (msg.turnDuration && TurnDurationJSON._toInt(msg.turnDuration)) {
      json["turnDuration"] = msg.turnDuration;
    }
    if (msg.disableDoraHighlights != void 0) {
      json["disableDoraHighlights"] = msg.disableDoraHighlights;
    }
    if (msg.disableWaitPopups != void 0) {
      json["disableWaitPopups"] = msg.disableWaitPopups;
    }
    if (msg.delayedKanDora != void 0) {
      json["delayedKanDora"] = msg.delayedKanDora;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _complexUma_ = json["complexUma"] ?? json["complex_uma"];
    if (_complexUma_) {
      ComplexUmaJSON._readMessage(msg.complexUma, _complexUma_);
    }
    const _endingPolicy_ = json["endingPolicy"] ?? json["ending_policy"];
    if (_endingPolicy_) {
      msg.endingPolicy = EndingPolicy._fromInt(_endingPolicy_);
    }
    const _uma_ = json["uma"];
    if (_uma_) {
      UmaJSON._readMessage(msg.uma, _uma_);
    }
    const _umaType_ = json["umaType"] ?? json["uma_type"];
    if (_umaType_) {
      msg.umaType = UmaType._fromInt(_umaType_);
    }
    const _doubleronHonbaAtamahane_ = json["doubleronHonbaAtamahane"] ?? json["doubleron_honba_atamahane"];
    if (_doubleronHonbaAtamahane_) {
      msg.doubleronHonbaAtamahane = _doubleronHonbaAtamahane_;
    }
    const _doubleronRiichiAtamahane_ = json["doubleronRiichiAtamahane"] ?? json["doubleron_riichi_atamahane"];
    if (_doubleronRiichiAtamahane_) {
      msg.doubleronRiichiAtamahane = _doubleronRiichiAtamahane_;
    }
    const _equalizeUma_ = json["equalizeUma"] ?? json["equalize_uma"];
    if (_equalizeUma_) {
      msg.equalizeUma = _equalizeUma_;
    }
    const _extraChomboPayments_ = json["extraChomboPayments"] ?? json["extra_chombo_payments"];
    if (_extraChomboPayments_) {
      msg.extraChomboPayments = _extraChomboPayments_;
    }
    const _playAdditionalRounds_ = json["playAdditionalRounds"] ?? json["play_additional_rounds"];
    if (_playAdditionalRounds_) {
      msg.playAdditionalRounds = _playAdditionalRounds_;
    }
    const _riichiGoesToWinner_ = json["riichiGoesToWinner"] ?? json["riichi_goes_to_winner"];
    if (_riichiGoesToWinner_) {
      msg.riichiGoesToWinner = _riichiGoesToWinner_;
    }
    const _tonpuusen_ = json["tonpuusen"];
    if (_tonpuusen_) {
      msg.tonpuusen = _tonpuusen_;
    }
    const _withAbortives_ = json["withAbortives"] ?? json["with_abortives"];
    if (_withAbortives_) {
      msg.withAbortives = _withAbortives_;
    }
    const _withAtamahane_ = json["withAtamahane"] ?? json["with_atamahane"];
    if (_withAtamahane_) {
      msg.withAtamahane = _withAtamahane_;
    }
    const _withTobi_ = json["withTobi"] ?? json["with_tobi"];
    if (_withTobi_) {
      msg.withTobi = _withTobi_;
    }
    const _withKazoe_ = json["withKazoe"] ?? json["with_kazoe"];
    if (_withKazoe_) {
      msg.withKazoe = _withKazoe_;
    }
    const _withKiriageMangan_ = json["withKiriageMangan"] ?? json["with_kiriage_mangan"];
    if (_withKiriageMangan_) {
      msg.withKiriageMangan = _withKiriageMangan_;
    }
    const _withKuitan_ = json["withKuitan"] ?? json["with_kuitan"];
    if (_withKuitan_) {
      msg.withKuitan = _withKuitan_;
    }
    const _withLeadingDealerGameOver_ = json["withLeadingDealerGameOver"] ?? json["with_leading_dealer_game_over"];
    if (_withLeadingDealerGameOver_) {
      msg.withLeadingDealerGameOver = _withLeadingDealerGameOver_;
    }
    const _withMultiYakumans_ = json["withMultiYakumans"] ?? json["with_multi_yakumans"];
    if (_withMultiYakumans_) {
      msg.withMultiYakumans = _withMultiYakumans_;
    }
    const _withNagashiMangan_ = json["withNagashiMangan"] ?? json["with_nagashi_mangan"];
    if (_withNagashiMangan_) {
      msg.withNagashiMangan = _withNagashiMangan_;
    }
    const _withWinningDealerHonbaSkipped_ = json["withWinningDealerHonbaSkipped"] ?? json["with_winning_dealer_honba_skipped"];
    if (_withWinningDealerHonbaSkipped_) {
      msg.withWinningDealerHonbaSkipped = _withWinningDealerHonbaSkipped_;
    }
    const _chipsValue_ = json["chipsValue"] ?? json["chips_value"];
    if (_chipsValue_) {
      msg.chipsValue = protoscript.parseNumber(_chipsValue_);
    }
    const _chomboAmount_ = json["chomboAmount"] ?? json["chombo_amount"];
    if (_chomboAmount_) {
      msg.chomboAmount = protoscript.parseNumber(_chomboAmount_);
    }
    const _gameExpirationTime_ = json["gameExpirationTime"] ?? json["game_expiration_time"];
    if (_gameExpirationTime_) {
      msg.gameExpirationTime = protoscript.parseNumber(_gameExpirationTime_);
    }
    const _goalPoints_ = json["goalPoints"] ?? json["goal_points"];
    if (_goalPoints_) {
      msg.goalPoints = protoscript.parseNumber(_goalPoints_);
    }
    const _maxPenalty_ = json["maxPenalty"] ?? json["max_penalty"];
    if (_maxPenalty_) {
      msg.maxPenalty = protoscript.parseNumber(_maxPenalty_);
    }
    const _minPenalty_ = json["minPenalty"] ?? json["min_penalty"];
    if (_minPenalty_) {
      msg.minPenalty = protoscript.parseNumber(_minPenalty_);
    }
    const _oka_ = json["oka"];
    if (_oka_) {
      msg.oka = protoscript.parseNumber(_oka_);
    }
    const _penaltyStep_ = json["penaltyStep"] ?? json["penalty_step"];
    if (_penaltyStep_) {
      msg.penaltyStep = protoscript.parseNumber(_penaltyStep_);
    }
    const _replacementPlayerFixedPoints_ = json["replacementPlayerFixedPoints"] ?? json["replacement_player_fixed_points"];
    if (_replacementPlayerFixedPoints_) {
      msg.replacementPlayerFixedPoints = protoscript.parseNumber(
        _replacementPlayerFixedPoints_
      );
    }
    const _replacementPlayerOverrideUma_ = json["replacementPlayerOverrideUma"] ?? json["replacement_player_override_uma"];
    if (_replacementPlayerOverrideUma_) {
      msg.replacementPlayerOverrideUma = protoscript.parseNumber(
        _replacementPlayerOverrideUma_
      );
    }
    const _startPoints_ = json["startPoints"] ?? json["start_points"];
    if (_startPoints_) {
      msg.startPoints = protoscript.parseNumber(_startPoints_);
    }
    const _startRating_ = json["startRating"] ?? json["start_rating"];
    if (_startRating_) {
      msg.startRating = protoscript.parseNumber(_startRating_);
    }
    const _allowedYaku_ = json["allowedYaku"] ?? json["allowed_yaku"];
    if (_allowedYaku_) {
      msg.allowedYaku = _allowedYaku_.map(protoscript.parseNumber);
    }
    const _yakuWithPao_ = json["yakuWithPao"] ?? json["yaku_with_pao"];
    if (_yakuWithPao_) {
      msg.yakuWithPao = _yakuWithPao_.map(protoscript.parseNumber);
    }
    const _withYakitori_ = json["withYakitori"] ?? json["with_yakitori"];
    if (_withYakitori_) {
      msg.withYakitori = _withYakitori_;
    }
    const _yakitoriPenalty_ = json["yakitoriPenalty"] ?? json["yakitori_penalty"];
    if (_yakitoriPenalty_) {
      msg.yakitoriPenalty = protoscript.parseNumber(_yakitoriPenalty_);
    }
    const _doubleYakuman_ = json["doubleYakuman"] ?? json["double_yakuman"];
    if (_doubleYakuman_) {
      msg.doubleYakuman = _doubleYakuman_.map(protoscript.parseNumber);
    }
    const _useAggregatedYakuhai_ = json["useAggregatedYakuhai"] ?? json["use_aggregated_yakuhai"];
    if (_useAggregatedYakuhai_) {
      msg.useAggregatedYakuhai = _useAggregatedYakuhai_;
    }
    const _withSanma_ = json["withSanma"] ?? json["with_sanma"];
    if (_withSanma_) {
      msg.withSanma = _withSanma_;
    }
    const _sanmaDrawPayments_ = json["sanmaDrawPayments"] ?? json["sanma_draw_payments"];
    if (_sanmaDrawPayments_) {
      msg.sanmaDrawPayments = protoscript.parseNumber(_sanmaDrawPayments_);
    }
    const _sanmaChomboPayments_ = json["sanmaChomboPayments"] ?? json["sanma_chombo_payments"];
    if (_sanmaChomboPayments_) {
      msg.sanmaChomboPayments = protoscript.parseNumber(_sanmaChomboPayments_);
    }
    const _chomboCountsAsHand_ = json["chomboCountsAsHand"] ?? json["chombo_counts_as_hand"];
    if (_chomboCountsAsHand_) {
      msg.chomboCountsAsHand = _chomboCountsAsHand_;
    }
    const _honbaValuePerPlayer_ = json["honbaValuePerPlayer"] ?? json["honba_value_per_player"];
    if (_honbaValuePerPlayer_) {
      msg.honbaValuePerPlayer = protoscript.parseNumber(_honbaValuePerPlayer_);
    }
    const _allowTripleRonWithAbortives_ = json["allowTripleRonWithAbortives"] ?? json["allow_triple_ron_with_abortives"];
    if (_allowTripleRonWithAbortives_) {
      msg.allowTripleRonWithAbortives = _allowTripleRonWithAbortives_;
    }
    const _withAkadora_ = json["withAkadora"] ?? json["with_akadora"];
    if (_withAkadora_) {
      msg.withAkadora = _withAkadora_;
    }
    const _turnDuration_ = json["turnDuration"] ?? json["turn_duration"];
    if (_turnDuration_) {
      msg.turnDuration = TurnDuration._fromInt(_turnDuration_);
    }
    const _disableDoraHighlights_ = json["disableDoraHighlights"] ?? json["disable_dora_highlights"];
    if (_disableDoraHighlights_) {
      msg.disableDoraHighlights = _disableDoraHighlights_;
    }
    const _disableWaitPopups_ = json["disableWaitPopups"] ?? json["disable_wait_popups"];
    if (_disableWaitPopups_) {
      msg.disableWaitPopups = _disableWaitPopups_;
    }
    const _delayedKanDora_ = json["delayedKanDora"] ?? json["delayed_kan_dora"];
    if (_delayedKanDora_) {
      msg.delayedKanDora = _delayedKanDora_;
    }
    return msg;
  }
};
export const MajsoulSearchExJSON = {
  /**
   * Serializes MajsoulSearchEx to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(MajsoulSearchExJSON._writeMessage(msg));
  },
  /**
   * Deserializes MajsoulSearchEx from JSON.
   */
  decode: function(json) {
    return MajsoulSearchExJSON._readMessage(
      MajsoulSearchExJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes MajsoulSearchEx with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      nickname: "",
      accountId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.nickname) {
      json["nickname"] = msg.nickname;
    }
    if (msg.accountId) {
      json["accountId"] = msg.accountId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _nickname_ = json["nickname"];
    if (_nickname_) {
      msg.nickname = _nickname_;
    }
    const _accountId_ = json["accountId"] ?? json["account_id"];
    if (_accountId_) {
      msg.accountId = protoscript.parseNumber(_accountId_);
    }
    return msg;
  }
};
export const MajsoulPersonMappingJSON = {
  /**
   * Serializes MajsoulPersonMapping to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(MajsoulPersonMappingJSON._writeMessage(msg));
  },
  /**
   * Deserializes MajsoulPersonMapping from JSON.
   */
  decode: function(json) {
    return MajsoulPersonMappingJSON._readMessage(
      MajsoulPersonMappingJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes MajsoulPersonMapping with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      nickname: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.nickname) {
      json["nickname"] = msg.nickname;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _nickname_ = json["nickname"];
    if (_nickname_) {
      msg.nickname = _nickname_;
    }
    return msg;
  }
};
export const GenericSuccessResponseJSON = {
  /**
   * Serializes GenericSuccessResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(GenericSuccessResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes GenericSuccessResponse from JSON.
   */
  decode: function(json) {
    return GenericSuccessResponseJSON._readMessage(
      GenericSuccessResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes GenericSuccessResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      success: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.success) {
      json["success"] = msg.success;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _success_ = json["success"];
    if (_success_) {
      msg.success = _success_;
    }
    return msg;
  }
};
export const GenericEventPayloadJSON = {
  /**
   * Serializes GenericEventPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(GenericEventPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes GenericEventPayload from JSON.
   */
  decode: function(json) {
    return GenericEventPayloadJSON._readMessage(
      GenericEventPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes GenericEventPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      eventId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.eventId) {
      json["eventId"] = msg.eventId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _eventId_ = json["eventId"] ?? json["event_id"];
    if (_eventId_) {
      msg.eventId = protoscript.parseNumber(_eventId_);
    }
    return msg;
  }
};
export const GenericSessionPayloadJSON = {
  /**
   * Serializes GenericSessionPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(GenericSessionPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes GenericSessionPayload from JSON.
   */
  decode: function(json) {
    return GenericSessionPayloadJSON._readMessage(
      GenericSessionPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes GenericSessionPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      sessionHash: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.sessionHash) {
      json["sessionHash"] = msg.sessionHash;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _sessionHash_ = json["sessionHash"] ?? json["session_hash"];
    if (_sessionHash_) {
      msg.sessionHash = _sessionHash_;
    }
    return msg;
  }
};
