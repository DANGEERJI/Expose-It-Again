package com.example.exposeit.Post.Entity;

import com.example.exposeit.Global.Exception.BadRequestException;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

public enum IndianState {
    IN_AN("IN-AN", "Andaman and Nicobar Islands"),
    IN_AP("IN-AP", "Andhra Pradesh"),
    IN_AR("IN-AR", "Arunachal Pradesh"),
    IN_AS("IN-AS", "Assam"),
    IN_BR("IN-BR", "Bihar"),
    IN_CH("IN-CH", "Chandigarh"),
    IN_CT("IN-CT", "Chhattisgarh"),
    IN_DH("IN-DH", "Dadra and Nagar Haveli and Daman and Diu"),
    IN_DL("IN-DL", "Delhi"),
    IN_GA("IN-GA", "Goa"),
    IN_GJ("IN-GJ", "Gujarat"),
    IN_HP("IN-HP", "Himachal Pradesh"),
    IN_HR("IN-HR", "Haryana"),
    IN_JH("IN-JH", "Jharkhand"),
    IN_JK("IN-JK", "Jammu and Kashmir"),
    IN_KA("IN-KA", "Karnataka"),
    IN_KL("IN-KL", "Kerala"),
    IN_LA("IN-LA", "Ladakh"),
    IN_LD("IN-LD", "Lakshadweep"),
    IN_MH("IN-MH", "Maharashtra"),
    IN_ML("IN-ML", "Meghalaya"),
    IN_MN("IN-MN", "Manipur"),
    IN_MP("IN-MP", "Madhya Pradesh"),
    IN_MZ("IN-MZ", "Mizoram"),
    IN_NL("IN-NL", "Nagaland"),
    IN_OD("IN-OD", "Odisha"),
    IN_PB("IN-PB", "Punjab"),
    IN_PY("IN-PY", "Puducherry"),
    IN_RJ("IN-RJ", "Rajasthan"),
    IN_SK("IN-SK", "Sikkim"),
    IN_TN("IN-TN", "Tamil Nadu"),
    IN_TG("IN-TG", "Telangana"),
    IN_TR("IN-TR", "Tripura"),
    IN_UP("IN-UP", "Uttar Pradesh"),
    IN_UK("IN-UK", "Uttarakhand"),
    IN_WB("IN-WB", "West Bengal");

    private final String code;
    private final String name;

    private static final Map<String, IndianState> BY_CODE;

    static {
        Map<String, IndianState> map = new HashMap<>();
        for (IndianState s : values()) {
            map.put(s.code.toUpperCase(), s);
        }
        BY_CODE = Collections.unmodifiableMap(map);
    }

    IndianState(String code, String name) {
        this.code = code;
        this.name = name;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public static IndianState fromCode(String code) {
        if (code == null || code.isBlank()) {
            throw new BadRequestException("State code cannot be null or empty");
        }
        IndianState state = BY_CODE.get(code.trim().toUpperCase());
        if (state == null) {
            throw new BadRequestException("Invalid or unknown state code: " + code);
        }
        return state;
    }

    public static Optional<IndianState> findByCode(String code) {
        if (code == null || code.isBlank()) {
            return Optional.empty();
        }
        return Optional.ofNullable(BY_CODE.get(code.trim().toUpperCase()));
    }
}

