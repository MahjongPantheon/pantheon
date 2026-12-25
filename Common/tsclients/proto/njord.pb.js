import * as protoscript from "protoscript";
import { JSONrequest, PBrequest } from "twirpscript";
export { MIN_SUPPORTED_VERSION_0_0_56 } from "twirpscript";
import * as protoAtoms from "./atoms.pb";
export async function GetPantheonLobbyPlayers(genericEventPayload, config) {
  const response = await PBrequest(
    "/common.Njord/GetPantheonLobbyPlayers",
    protoAtoms.GenericEventPayload.encode(genericEventPayload),
    config
  );
  return NjordLobbyPlayersResponse.decode(response);
}
export async function UpdatePantheonTournaments(njordTournamentUpdatePayload, config) {
  const response = await PBrequest(
    "/common.Njord/UpdatePantheonTournaments",
    NjordTournamentUpdatePayload.encode(njordTournamentUpdatePayload),
    config
  );
  return protoAtoms.GenericSuccessResponse.decode(response);
}
export async function GetPantheonLobbyPlayersJSON(genericEventPayload, config) {
  const response = await JSONrequest(
    "/common.Njord/GetPantheonLobbyPlayers",
    protoAtoms.GenericEventPayloadJSON.encode(genericEventPayload),
    config
  );
  return NjordLobbyPlayersResponseJSON.decode(response);
}
export async function UpdatePantheonTournamentsJSON(njordTournamentUpdatePayload, config) {
  const response = await JSONrequest(
    "/common.Njord/UpdatePantheonTournaments",
    NjordTournamentUpdatePayloadJSON.encode(njordTournamentUpdatePayload),
    config
  );
  return protoAtoms.GenericSuccessResponseJSON.decode(response);
}
export function createNjord(service) {
  return {
    name: "common.Njord",
    methods: {
      GetPantheonLobbyPlayers: {
        name: "GetPantheonLobbyPlayers",
        handler: service.GetPantheonLobbyPlayers,
        input: {
          protobuf: protoAtoms.GenericEventPayload,
          json: protoAtoms.GenericEventPayloadJSON
        },
        output: {
          protobuf: NjordLobbyPlayersResponse,
          json: NjordLobbyPlayersResponseJSON
        }
      },
      UpdatePantheonTournaments: {
        name: "UpdatePantheonTournaments",
        handler: service.UpdatePantheonTournaments,
        input: {
          protobuf: NjordTournamentUpdatePayload,
          json: NjordTournamentUpdatePayloadJSON
        },
        output: {
          protobuf: protoAtoms.GenericSuccessResponse,
          json: protoAtoms.GenericSuccessResponseJSON
        }
      }
    }
  };
}
export const NjordTournamentUpdatePayload = {
  /**
   * Serializes NjordTournamentUpdatePayload to protobuf.
   */
  encode: function(_msg) {
    return new Uint8Array();
  },
  /**
   * Deserializes NjordTournamentUpdatePayload from protobuf.
   */
  decode: function(_bytes) {
    return {};
  },
  /**
   * Initializes NjordTournamentUpdatePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(_msg, writer) {
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(_msg, _reader) {
    return _msg;
  }
};
export const NjordLobbyPlayersResponse = {
  /**
   * Serializes NjordLobbyPlayersResponse to protobuf.
   */
  encode: function(msg) {
    return NjordLobbyPlayersResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes NjordLobbyPlayersResponse from protobuf.
   */
  decode: function(bytes) {
    return NjordLobbyPlayersResponse._readMessage(
      NjordLobbyPlayersResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes NjordLobbyPlayersResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.playerIds?.length) {
      writer.writePackedInt32(1, msg.playerIds);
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
          if (reader.isDelimited()) {
            msg.playerIds.push(...reader.readPackedInt32());
          } else {
            msg.playerIds.push(reader.readInt32());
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
export const NjordTournamentUpdatePayloadJSON = {
  /**
   * Serializes NjordTournamentUpdatePayload to JSON.
   */
  encode: function(_msg) {
    return "{}";
  },
  /**
   * Deserializes NjordTournamentUpdatePayload from JSON.
   */
  decode: function(_json) {
    return {};
  },
  /**
   * Initializes NjordTournamentUpdatePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(_msg) {
    return {};
  },
  /**
   * @private
   */
  _readMessage: function(msg, _json) {
    return msg;
  }
};
export const NjordLobbyPlayersResponseJSON = {
  /**
   * Serializes NjordLobbyPlayersResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(NjordLobbyPlayersResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes NjordLobbyPlayersResponse from JSON.
   */
  decode: function(json) {
    return NjordLobbyPlayersResponseJSON._readMessage(
      NjordLobbyPlayersResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes NjordLobbyPlayersResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      playerIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.playerIds?.length) {
      json["playerIds"] = msg.playerIds;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _playerIds_ = json["playerIds"] ?? json["player_ids"];
    if (_playerIds_) {
      msg.playerIds = _playerIds_.map(protoscript.parseNumber);
    }
    return msg;
  }
};
